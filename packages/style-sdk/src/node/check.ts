import fs from "node:fs/promises";
import path from "node:path";
import type { CheckFinding, StylePackData } from "@lore/shared";
import { structuralProblems, sampleShotLists } from "../samples";
import { bundlePack } from "./bundle";
import { contactSheet } from "./contact-sheet";
import { readPackDir } from "./files";
import { loadPack } from "./load";
import type { DefinedStylePack } from "../define";
import { MANIFEST_FILE, type Manifest } from "./manifest";
import { renderSamples } from "./render";
import { CheckResultSchema, makeStage, STAGE_ORDER, type CheckResult, type Stage } from "./result";
import { isManifestFinding, missingFiles, scanPack } from "./scan";
import { scanBrandText } from "./brands";

export interface CheckOptions {
  /** The pack's folder. */
  srcDir: string;
  /** Where results go: result.json, index.html, pack.js, stills/, preview.mp4. */
  outDir: string;
  /** Still resolution: 0.5 = 540 x 960. */
  scale?: number;
  /** Render a short preview clip too. */
  preview?: boolean;
  /** Stop after the build (no Chrome needed). The result is never "ok": the upload check always renders. */
  skipRender?: boolean;
  onProgress?: (message: string) => void;
}

/**
 * The whole check, the same one that runs on upload: read the files, scan them, build the pack, load it, check its
 * catalog, render the three sample ShotLists and look at the frames, and scan for brand logos. Runs the pack's code
 * (loading it, rendering it): on the platform this only happens inside the sandbox.
 */
export async function checkPack(o: CheckOptions): Promise<CheckResult> {
  const started = Date.now();
  const log = o.onProgress ?? (() => undefined);
  const out = path.resolve(o.outDir);
  await fs.mkdir(out, { recursive: true });

  const stageFindings: Record<string, CheckFinding[]> = { manifest: [], static: [], build: [], render: [], logos: [] };
  const ran = { static: true, build: false, render: false };
  let manifest: Manifest | null = null;
  let pack: StylePackData | null = null;
  let defined: DefinedStylePack | null = null;
  let stills: CheckResult["stills"] = [];
  let preview: string | null = null;
  let bundle: string | null = null;

  log("Reading the files");
  const { files, skipped } = await readPackDir(o.srcDir);
  for (const s of skipped) stageFindings.static!.push({ level: "warn", message: `Left out: ${s}` });

  log("Scanning files and code");
  const scan = scanPack(files);
  manifest = scan.manifest;
  for (const f of scan.findings) (isManifestFinding(f) ? stageFindings.manifest! : stageFindings.static!).push(f);
  stageFindings.logos!.push(...scanBrandText(files));
  const scanErrors = scan.findings.some((f) => f.level === "error");

  if (!scanErrors && manifest) {
    ran.build = true;
    const buildDir = path.join(out, ".build");
    await fs.mkdir(buildDir, { recursive: true });
    log("Building the style");
    const nodeBundle = await bundlePack({ srcDir: o.srcDir, entry: manifest.entry, outFile: path.join(buildDir, "pack.node.mjs"), target: "node" });
    if (!nodeBundle.ok) for (const e of nodeBundle.errors) stageFindings.build!.push({ level: "error", message: e });
    else {
      for (const w of nodeBundle.warnings) stageFindings.build!.push({ level: "warn", message: w });
      const loaded = await loadPack(nodeBundle.outFile);
      if (!loaded.ok) for (const e of loaded.errors) stageFindings.manifest!.push({ level: "error", message: e });
      else {
        pack = loaded.data;
        defined = loaded.pack;
        if (loaded.data.slug !== manifest.slug) stageFindings.manifest!.push({ level: "error", where: MANIFEST_FILE, message: `slug is "${manifest.slug}" here but "${loaded.data.slug}" in defineStylePack.` });
        if (loaded.data.kind !== manifest.kind) stageFindings.manifest!.push({ level: "error", where: MANIFEST_FILE, message: `kind is "${manifest.kind}" here but "${loaded.data.kind}" in defineStylePack.` });
        for (const m of missingFiles(loaded.data.referenceFrames, files)) stageFindings.manifest!.push({ level: "error", message: `Reference frame ${m} is not in the pack.` });
        if (loaded.data.referenceFrames.length < 3) stageFindings.manifest!.push({ level: "warn", message: "Add 3 to 6 reference frames (finished frames from your style) so the planner and QA can compare against them." });
        if (stageFindings.manifest!.every((f) => f.level !== "error")) {
          const browserBundle = await bundlePack({ srcDir: o.srcDir, entry: manifest.entry, outFile: path.join(out, "pack.js"), target: "browser" });
          if (!browserBundle.ok) for (const e of browserBundle.errors) stageFindings.build!.push({ level: "error", message: e });
          else {
            bundle = "pack.js";
            for (const w of browserBundle.warnings) stageFindings.build!.push({ level: "warn", message: w });
            ran.render = true;
          }
        }
      }
    }
    await fs.rm(buildDir, { recursive: true, force: true });
  }

  if (ran.render && defined && bundle && !o.skipRender) {
    const samples = sampleShotLists({ catalog: defined.catalog, heldProps: defined.heldProps, worldProps: defined.worldProps });
    for (const sample of samples) {
      for (const problem of structuralProblems(sample.shotList, defined.catalog)) {
        stageFindings.render!.push({ level: "error", where: `sample ${sample.id}`, message: `The sample is not a valid shot list for this catalog: ${problem}` });
      }
    }
    if (stageFindings.render!.every((f) => f.level !== "error")) {
      log("Rendering the sample shot lists");
      const rendered = await renderSamples({ bundleFile: path.join(out, bundle), outDir: out, samples, scale: o.scale ?? 0.5, preview: o.preview ?? false, onProgress: log });
      stills = rendered.stills.map(({ file, sample, hook, frame, label, bytes, hash }) => ({ file, sample, hook, frame, label, bytes, hash }));
      preview = rendered.preview ?? null;
      stageFindings.render!.push(...rendered.findings);
    }
    await fs.rm(path.join(out, "serve"), { recursive: true, force: true });
  }
  return finish();

  async function finish(): Promise<CheckResult> {
    const stages: Stage[] = STAGE_ORDER.map((name) => {
      const findings = stageFindings[name]!;
      switch (name) {
        case "manifest": return makeStage(name, findings, true);
        case "static": return makeStage(name, findings, ran.static);
        case "build": return makeStage(name, findings, ran.build);
        case "render": return makeStage(name, findings, ran.render && !o.skipRender, { frames: stills.length, ...(o.skipRender ? { skipped: "Skipped on request." } : {}) });
        case "logos": return makeStage(name, findings, true);
      }
    });
    const result: CheckResult = CheckResultSchema.parse({
      version: 1,
      ok: stages.every((s) => s.status === "passed" || s.status === "warn") && stages.some((s) => s.name === "render" && s.status !== "skipped"),
      durationMs: Date.now() - started,
      manifest,
      pack,
      stages,
      stills,
      preview,
      bundle,
    });
    await fs.writeFile(path.join(out, "result.json"), JSON.stringify(result, null, 2));
    await fs.writeFile(path.join(out, "index.html"), contactSheet(result));
    return result;
  }
}
