import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { MAX_PACK_BYTES, submissionPaths, type CheckFinding, type CheckName } from "@lore/shared";
import {
  CheckResultSchema, PACK_LIMITS, isManifestFinding, judgeStills, makeStage, safeUnzip, scanBrandText, scanPack,
  stripWrapperFolder, writePackDir, missingFiles, STAGE_ORDER,
  type PackFile, type Stage, type StillRecord,
} from "@lore/style-sdk/static";
import type { LogoFinding, LogoImage } from "@lore/ai";
import type { SandboxRunner } from "./sandbox";
import type { Claimed, CheckerStore, Outcome } from "./store";

const RESULT_MAX_BYTES = 2 * 1024 * 1024;
const STILL_MAX_BYTES = 4 * 1024 * 1024;
const PREVIEW_MAX_BYTES = 25 * 1024 * 1024;
/** Frames sent to the logo scan: hook A's shots, plus the pack's own reference frames. */
const MAX_SCAN_IMAGES = 30;
const STILL_SCALE = 0.5;

export interface PipelineDeps {
  store: CheckerStore;
  sandbox: SandboxRunner;
  /** Looks at images for real brand logos. Null = no AI key: the reviewer does it by eye. */
  scanLogos: ((images: LogoImage[]) => Promise<LogoFinding[]>) | null;
  logoFindings: (findings: LogoFinding[]) => CheckFinding[];
  timeoutMs: number;
  log?: (message: string) => void;
}

const PNG = [0x89, 0x50, 0x4e, 0x47];
const JPEG = [0xff, 0xd8, 0xff];
const isPng = (b: Uint8Array) => PNG.every((x, i) => b[i] === x);
const imageType = (b: Uint8Array): LogoImage["mediaType"] | null =>
  isPng(b) ? "image/png" : JPEG.every((x, i) => b[i] === x) ? "image/jpeg" : b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP" ? "image/webp" : null;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 400);
/** Text from the creator's code, safe to put in a finding: one line, no markup, short. */
const plain = (s: string, max = 300) => s.replace(/[\u0000-\u001f\u007f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

type Findings = Record<CheckName, CheckFinding[]>;
const emptyFindings = (): Findings => ({ manifest: [], static: [], build: [], render: [], logos: [] });

const dedupe = (list: CheckFinding[]) => {
  const seen = new Set<string>();
  return list.filter((f) => {
    const k = `${f.level}|${f.where ?? ""}|${f.message}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
};

/** A path from the sandbox's result.json that stays inside the output folder, as a real file; or null. */
async function safeFile(outputDir: string, rel: string, maxBytes: number): Promise<{ abs: string; bytes: Uint8Array } | null> {
  const abs = path.resolve(outputDir, rel);
  if (!abs.startsWith(path.resolve(outputDir) + path.sep)) return null;
  try {
    const real = await fs.realpath(abs);
    const realRoot = await fs.realpath(outputDir);
    if (!real.startsWith(realRoot + path.sep)) return null;
    const st = await fs.lstat(abs);
    if (!st.isFile() || st.size > maxBytes) return null;
    return { abs, bytes: new Uint8Array(await fs.readFile(real)) };
  } catch {
    return null;
  }
}

/**
 * One submission, start to finish. The order matters for safety:
 *   1. everything that can be decided WITHOUT running the creator's code is decided first, on the host: the zip, the
 *      manifest, the static scan, the brand-name scan. Any error there ends the check: the code never runs.
 *   2. the sandbox builds and renders the pack. Its result.json is untrusted: it is parsed with a strict schema, every
 *      file it names must be a real file inside the output folder, and the frames are judged again here.
 *   3. the frames go to the logo scan; everything is stored and the submission goes to review.
 */
export async function checkSubmission(sub: Claimed, deps: PipelineDeps): Promise<Outcome> {
  const { store } = deps;
  const log = deps.log ?? (() => undefined);
  const findings = emptyFindings();
  const ran = { manifest: true, static: false, build: false, render: false, logos: true };
  let packData: Outcome["pack_data"] = null;
  let manifest: unknown = null;
  let frames = 0;
  const out: Outcome = { status: "failed", pack_data: null, manifest: null, bundle_path: null, preview_path: null, sample_paths: [], reference_paths: [] };
  const paths = submissionPaths(sub.creator_id, sub.id);

  const stagesNow = (): Stage[] => STAGE_ORDER.map((n) => makeStage(n, dedupe(findings[n]), ran[n], { frames }));
  const end = async (): Promise<Outcome> => {
    const stages = stagesNow();
    await store.saveStages(sub.id, stages);
    const ok = stages.every((s) => s.status === "passed" || s.status === "warn") && stages.find((s) => s.name === "render")?.status !== "skipped";
    return { ...out, status: ok ? "in_review" : "failed", pack_data: packData, manifest };
  };

  await store.saveStages(sub.id, STAGE_ORDER.map((name) => ({ name, status: "running" as const, summary: "Waiting for the checker…", findings: [] })) as never);

  // 1. On the host, without running anything.
  const zip = await store.download(sub.archive_path);
  if (!zip) {
    findings.static.push({ level: "error", message: "The uploaded file is missing. Upload the zip again." });
    ran.static = true;
    return end();
  }
  if (zip.length > MAX_PACK_BYTES || (sub.archive_bytes !== null && zip.length !== Number(sub.archive_bytes))) {
    findings.static.push({ level: "error", message: zip.length > MAX_PACK_BYTES ? `The zip is over ${MAX_PACK_BYTES / 1024 / 1024} MB.` : "The uploaded file is not the size that was announced. Upload it again." });
    ran.static = true;
    return end();
  }
  const unzipped = safeUnzip(zip);
  if (!unzipped.ok) {
    for (const p of unzipped.problems.slice(0, 20)) findings.static.push({ level: "error", message: plain(p) });
    ran.static = true;
    return end();
  }
  const files: PackFile[] = stripWrapperFolder(unzipped.files);
  ran.static = true;
  const scan = scanPack(files);
  for (const f of scan.findings) (isManifestFinding(f) ? findings.manifest : findings.static).push(f);
  findings.logos.push(...scanBrandText(files));
  manifest = scan.manifest;

  const style = await store.loadStyle(sub.style_id);
  if (scan.manifest) {
    if (scan.manifest.slug !== style.slug) findings.manifest.push({ level: "error", where: "lore-style.json", message: `slug is "${scan.manifest.slug}" but this style is "${style.slug}". Use the same slug.` });
    if (scan.manifest.kind !== style.kind) findings.manifest.push({ level: "error", where: "lore-style.json", message: `kind is "${scan.manifest.kind}" but this style is "${style.kind}".` });
  }
  if ([...findings.manifest, ...findings.static].some((f) => f.level === "error")) {
    log(`submission ${sub.id}: stopped before running anything (${findings.manifest.length + findings.static.length} problem(s))`);
    return end();
  }

  // 2. In the sandbox.
  const work = await fs.mkdtemp(path.join(os.tmpdir(), "lore-style-check-"));
  try {
    const inputDir = path.join(work, "input");
    const outputDir = path.join(work, "output");
    await fs.mkdir(outputDir, { recursive: true, mode: 0o777 });
    await writePackDir(inputDir, files);
    ran.build = true;
    ran.render = true;
    log(`submission ${sub.id}: running the check`);
    const run = await deps.sandbox.run({ inputDir, outputDir, timeoutMs: deps.timeoutMs });
    if (run.timedOut) {
      findings.build.push({ level: "error", message: `The check took longer than ${Math.round(deps.timeoutMs / 1000)} seconds and was stopped. Is something looping, or is the style too heavy?` });
      return end();
    }

    const resultFile = await safeFile(outputDir, "result.json", RESULT_MAX_BYTES);
    const parsed = resultFile ? CheckResultSchema.safeParse(safeJson(resultFile.bytes)) : null;
    if (!parsed?.success) {
      findings.build.push({ level: "error", message: `The check did not produce a result (exit ${run.exitCode}). Run "lore-style check" on your machine to see why.${run.log ? ` Last output: ${plain(run.log.slice(-400))}` : ""}` });
      return end();
    }
    const result = parsed.data;
    packData = result.pack;
    // The sandbox's view of what it ran. The host's own manifest (read before anything ran) is what is stored.
    for (const stage of result.stages) {
      if (stage.name === "manifest" || stage.name === "build" || stage.name === "render") findings[stage.name].push(...stage.findings);
    }
    const sandboxSkipped = (n: CheckName) => result.stages.find((s) => s.name === n)?.status === "skipped";
    if (sandboxSkipped("build")) ran.build = false;
    if (sandboxSkipped("render")) ran.render = false;

    // Verify the files it names.
    const verified: { rec: StillRecord; data: Uint8Array }[] = [];
    if (ran.render) {
      for (const s of result.stills) {
        const f = await safeFile(outputDir, s.file, STILL_MAX_BYTES);
        if (!f || !isPng(f.bytes)) {
          findings.render.push({ level: "error", where: s.file, message: "A frame the check listed is missing or is not a picture." });
          continue;
        }
        // Size and hash are measured here, not taken from the sandbox's word.
        verified.push({ rec: { ...s, bytes: f.bytes.length, hash: createHash("sha1").update(f.bytes).digest("hex") }, data: f.bytes });
      }
      const records = verified.map((v) => v.rec);
      frames = records.length;
      if (records.length < 9) findings.render.push({ level: "error", message: `Only ${records.length} frames were rendered; expected at least 9 across the 3 samples.` });
      findings.render.push(...judgeStills(records, STILL_SCALE));
      if (new Set(records.map((r) => r.sample)).size < 3) findings.render.push({ level: "error", message: "The check did not render all 3 sample shot lists." });
    }

    const bundle = result.bundle ? await safeFile(outputDir, result.bundle, PACK_LIMITS.bundleBytes) : null;
    if (ran.render && !bundle) findings.build.push({ level: "error", message: "The built style is missing from the check's output." });

    // 3. Logos, then store.
    const images: LogoImage[] = [];
    const hookA = verified.filter((v) => v.rec.hook === "A");
    const pick = hookA.length > MAX_SCAN_IMAGES - 6 ? hookA.filter((_, i) => i % Math.ceil(hookA.length / (MAX_SCAN_IMAGES - 6)) === 0) : hookA;
    for (const v of pick) images.push({ label: `${v.rec.sample} ${v.rec.label}`, mediaType: "image/png", data: v.data });
    const referencePaths = packData?.referenceFrames ?? [];
    for (const ref of referencePaths) {
      const file = files.find((f) => f.path === ref.replace(/^\.\//, ""));
      const type = file ? imageType(file.bytes) : null;
      if (file && type) images.push({ label: `reference ${file.path}`, mediaType: type, data: file.bytes });
    }
    if (!images.length) {
      // Nothing was rendered, so there is nothing to look at; the earlier errors already fail the submission.
    } else if (!deps.scanLogos) {
      findings.logos.push({ level: "warn", message: "The automatic logo scan did not run (no AI key is set). The reviewer will look for logos by eye." });
    } else {
      try {
        findings.logos.push(...deps.logoFindings(await deps.scanLogos(images)));
      } catch (e) {
        findings.logos.push({ level: "warn", message: `The automatic logo scan failed (${message(e)}). The reviewer will look for logos by eye.` });
      }
    }

    // Keep the work for the reviewer only when the checks left something worth reviewing.
    const hasErrors = stagesNow().some((s) => s.status === "failed");
    if (ran.render && bundle && !hasErrors) {
      out.bundle_path = paths.bundle;
      await store.upload(paths.bundle, bundle.bytes, "text/javascript");
      for (const v of verified) {
        const p = paths.still(v.rec.file);
        await store.upload(p, v.data, "image/png");
        out.sample_paths.push(p);
      }
      const preview = result.preview ? await safeFile(outputDir, result.preview, PREVIEW_MAX_BYTES) : null;
      if (preview) {
        await store.upload(paths.preview, preview.bytes, "video/mp4");
        out.preview_path = paths.preview;
      }
      const missing = new Set(missingFiles(referencePaths, files));
      for (const ref of referencePaths) {
        const rel = ref.replace(/^\.\//, "");
        const file = files.find((f) => f.path === rel);
        const type = file && !missing.has(ref) ? imageType(file.bytes) : null;
        if (file && type) {
          await store.upload(paths.reference(rel), file.bytes, type);
          out.reference_paths.push(paths.reference(rel));
        }
      }
    }
    return end();
  } finally {
    await fs.rm(work, { recursive: true, force: true }).catch(() => undefined);
  }
}

function safeJson(bytes: Uint8Array): unknown {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}
