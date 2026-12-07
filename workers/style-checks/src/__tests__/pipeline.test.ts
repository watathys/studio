import fs from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_PACK_BYTES } from "@lore/shared";
import { checkSubmission, type PipelineDeps } from "../pipeline";
import { enc, fakeSandbox, fakeStore, fakePng, goodFiles, goodResult, SUB, writeOutput, zipOf, type FakeStoreOptions } from "./helpers";

const noLogos = (): PipelineDeps["logoFindings"] => () => [];

async function run(opts: { store?: FakeStoreOptions; sandbox?: Parameters<typeof fakeSandbox>[0]; scanLogos?: PipelineDeps["scanLogos"]; logoFindings?: PipelineDeps["logoFindings"]; timeoutMs?: number } = {}) {
  const s = fakeStore(opts.store);
  const sb = fakeSandbox(opts.sandbox ?? (async (r) => void (await writeOutput(r.outputDir, goodResult()))));
  const outcome = await checkSubmission(SUB, {
    store: s.store, sandbox: sb.runner, scanLogos: opts.scanLogos === undefined ? async () => [] : opts.scanLogos, logoFindings: opts.logoFindings ?? noLogos(), timeoutMs: opts.timeoutMs ?? 1000,
  });
  const final = s.saved.at(-1)!.stages;
  const stage = (n: string) => final.find((x) => x.name === n)!;
  const messages = (n: string) => stage(n).findings.map((f) => f.message).join("\n");
  return { ...s, sb, outcome, stage, messages };
}

describe("a healthy submission", () => {
  it("passes every check, goes to review, and stores what the reviewer needs", async () => {
    const r = await run();
    expect(r.outcome.status).toBe("in_review");
    for (const n of ["manifest", "static", "build", "render", "logos"]) expect(["passed", "warn"]).toContain(r.stage(n).status);
    expect(r.stage("render").summary).toContain("21 frames");
    expect(r.outcome.pack_data?.slug).toBe("fixture");
    expect(r.outcome.manifest).toMatchObject({ slug: "fixture" });
    expect(r.outcome.bundle_path).toBe("cre1/sub1/out/pack.js");
    expect(r.outcome.preview_path).toBe("cre1/sub1/out/preview.mp4");
    expect(r.outcome.sample_paths).toHaveLength(21);
    expect(r.outcome.reference_paths).toEqual(["cre1/sub1/out/references/a.png"]);
    expect(r.uploads.get("cre1/sub1/out/stills/story-01.png")?.type).toBe("image/png");
    expect(r.uploads.get("cre1/sub1/out/preview.mp4")?.type).toBe("video/mp4");
  });

  it("saves every check as running first, so the page shows progress", async () => {
    const r = await run();
    expect(r.saved[0]!.stages.map((s) => s.status)).toEqual(["running", "running", "running", "running", "running"]);
  });

  it("gives the sandbox the pack read-only inputs: unzipped, wrapper folder removed", async () => {
    const wrapped = Object.fromEntries(Object.entries(goodFiles()).map(([k, v]) => [`my-style/${k}`, v]));
    const seen: string[] = [];
    const r = await run({
      store: { files: wrapped },
      sandbox: async (x) => {
        seen.push(...(await fs.readdir(x.inputDir)));
        await writeOutput(x.outputDir, goodResult());
      },
    });
    expect(r.outcome.status).toBe("in_review");
    expect(seen.sort()).toEqual(["lore-style.json", "references", "src"]);
  });

  it("cleans up its work folder", async () => {
    let input = "";
    await run({ sandbox: async (x) => { input = x.inputDir; await writeOutput(x.outputDir, goodResult()); } });
    await expect(fs.stat(input)).rejects.toThrow();
  });
});

describe("what stops before any code runs", () => {
  const neverRuns = async () => {
    throw new Error("the sandbox must not run");
  };
  it("a missing upload", async () => {
    const r = await run({ store: { archive: null }, sandbox: neverRuns });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("static")).toMatch(/missing/);
  });
  it("a file that is not a zip", async () => {
    const r = await run({ store: { archive: enc("not a zip") }, sandbox: neverRuns });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("static")).toMatch(/not a readable zip/);
  });
  it("a zip over the limit, and one that is not the announced size", async () => {
    const big = await run({ store: { archive: new Uint8Array(MAX_PACK_BYTES + 1) }, sandbox: neverRuns });
    expect(big.messages("static")).toMatch(/over 50 MB/);
    const s = fakeStore();
    const out = await checkSubmission({ ...SUB, archive_bytes: 5 }, { store: s.store, sandbox: fakeSandbox(neverRuns).runner, scanLogos: null, logoFindings: noLogos(), timeoutMs: 1 });
    expect(out.status).toBe("failed");
    expect(s.saved.at(-1)!.stages.find((x) => x.name === "static")!.findings[0]!.message).toMatch(/not the size/);
  });
  it("a path that escapes the folder, a disallowed file type", async () => {
    for (const name of ["../evil.ts", "run.sh"]) {
      const r = await run({ store: { archive: zipOf({ ...goodFiles(), [name]: enc("x") }) }, sandbox: neverRuns });
      expect(r.outcome.status, name).toBe("failed");
      expect(r.sb.runs).toHaveLength(0);
    }
  });
  it("dangerous code", async () => {
    const r = await run({ store: { files: goodFiles({ "src/pack.tsx": 'await fetch("https://x.example")' }) }, sandbox: neverRuns });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("static")).toMatch(/Network access/);
    expect(r.stage("build").status).toBe("skipped");
    expect(r.stage("render").status).toBe("skipped");
  });
  it("a manifest that does not match the style the creator uploaded to", async () => {
    const r = await run({ store: { style: { slug: "other", kind: "2d" } }, sandbox: neverRuns });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("manifest")).toMatch(/slug is "fixture" but this style is "other"/);
    const k = await run({ store: { style: { slug: "fixture", kind: "3d" } }, sandbox: neverRuns });
    expect(k.messages("manifest")).toMatch(/kind is "2d" but this style is "3d"/);
  });
});

describe("logo-named files", () => {
  it("fail the logo check but the rest still runs, so the creator sees every problem at once", async () => {
    const r = await run({ store: { files: goodFiles({ "src/nike-logo.svg": "<svg/>" }) } });
    expect(r.sb.runs).toHaveLength(1);
    expect(r.stage("logos").status).toBe("failed");
    expect(r.stage("render").status).toBe("passed");
    expect(r.outcome.status).toBe("failed");
    expect(r.uploads.size).toBe(0);
  });
});

describe("what the sandbox says is not trusted", () => {
  it("a timeout fails the build check and nothing else is read", async () => {
    const r = await run({ sandbox: () => ({ timedOut: true, exitCode: null }), timeoutMs: 5000 });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("build")).toMatch(/longer than 5 seconds/);
  });
  it("no result.json", async () => {
    const r = await run({ sandbox: () => ({ exitCode: 1, log: "Error: boom <script>alert(1)</script>" }) });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("build")).toMatch(/did not produce a result \(exit 1\)/);
    expect(r.messages("build")).not.toContain("<script>"); // the creator's output is made plain
  });
  it("a result.json that is garbage or breaks the schema", async () => {
    for (const body of ["{", JSON.stringify({ version: 1 }), JSON.stringify({ ...goodResult(), stills: [{ file: "../../etc/passwd", sample: "story", hook: "A", frame: 0, label: "x", bytes: 1, hash: "x" }] })]) {
      const r = await run({ sandbox: async (x) => void (await fs.writeFile(path.join(x.outputDir, "result.json"), body)) });
      expect(r.outcome.status).toBe("failed");
    }
  });
  it("a result.json that is too big", async () => {
    const r = await run({ sandbox: async (x) => void (await fs.writeFile(path.join(x.outputDir, "result.json"), " ".repeat(3 * 1024 * 1024))) });
    expect(r.outcome.status).toBe("failed");
  });
  it("frames the sandbox lists but did not write, or wrote as something else", async () => {
    const result = goodResult();
    const r = await run({
      sandbox: async (x) => {
        await writeOutput(x.outputDir, result, { skipFiles: [result.stills[0]!.file] });
        await fs.writeFile(path.join(x.outputDir, result.stills[1]!.file), enc("MZ this is not a png"));
      },
    });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("render")).toMatch(/missing or is not a picture/);
  });
  it("a frame that is a link to a file outside the output folder", async () => {
    await fs.writeFile("/tmp/lore-secret.txt", "secret");
    const result = goodResult();
    const r = await run({
      sandbox: async (x) => {
        await writeOutput(x.outputDir, result, { skipFiles: [result.stills[0]!.file] });
        await fs.symlink("/tmp/lore-secret.txt", path.join(x.outputDir, result.stills[0]!.file));
      },
    });
    expect(r.outcome.status).toBe("failed");
    expect([...r.uploads.values()].some((u) => new TextDecoder().decode(u.bytes) === "secret")).toBe(false);
  });
  it("judges the frames itself: blank frames fail even if the sandbox says all is well", async () => {
    const r = await run({ sandbox: async (x) => void (await writeOutput(x.outputDir, goodResult({ ok: true, stills: goodResult().stills.map((s) => ({ ...s, bytes: 99999 })) }), { blank: true })) });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("render")).toMatch(/blank/);
  });
  it("measures sizes and hashes itself, not from result.json", async () => {
    // Every frame claims a different hash, but the files are identical: the host sees through it.
    const same = fakePng();
    const result = goodResult();
    const r = await run({
      sandbox: async (x) => {
        await writeOutput(x.outputDir, result);
        for (const s of result.stills) await fs.writeFile(path.join(x.outputDir, s.file), same);
      },
    });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("render")).toMatch(/pixel-identical/);
  });
  it("too few frames, or fewer than 3 samples", async () => {
    const few = goodResult({ stills: goodResult().stills.filter((s) => s.sample === "story") });
    const r = await run({ sandbox: async (x) => void (await writeOutput(x.outputDir, few)) });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("render")).toMatch(/did not render all 3 sample/);
  });
  it("a missing bundle", async () => {
    const r = await run({ sandbox: async (x) => { await writeOutput(x.outputDir, goodResult()); await fs.rm(path.join(x.outputDir, "pack.js")); } });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("build")).toMatch(/missing from the check's output/);
  });
  it("carries the sandbox's own errors through", async () => {
    const result = goodResult({ stages: [{ name: "build", status: "failed", summary: "x", findings: [{ level: "error", message: 'Could not resolve "lodash"' }] }] });
    const r = await run({ sandbox: async (x) => void (await writeOutput(x.outputDir, result)) });
    expect(r.outcome.status).toBe("failed");
    expect(r.messages("build")).toContain("lodash");
  });
  it("does not upload anything for a failing pack", async () => {
    const r = await run({ sandbox: async (x) => void (await writeOutput(x.outputDir, goodResult(), { blank: true })) });
    expect(r.uploads.size).toBe(0);
    expect(r.outcome.bundle_path).toBeNull();
  });
});

describe("logo scan", () => {
  it("sends hook A frames and reference frames, and a confident logo fails the submission", async () => {
    let sent: string[] = [];
    const r = await run({
      scanLogos: async (images) => {
        sent = images.map((i) => i.label);
        return [{ where: "story s1", brand: "Nike", kind: "logo_mark", confidence: 0.95 }];
      },
      logoFindings: (f) => f.map((x) => ({ level: "error" as const, where: x.where, message: `logo ${x.brand}` })),
    });
    expect(sent).toContain("story s1");
    expect(sent).toContain("reference references/a.png");
    expect(sent.some((l) => l.includes("hook B"))).toBe(false);
    expect(r.outcome.status).toBe("failed");
    expect(r.stage("logos").status).toBe("failed");
    expect(r.uploads.size).toBe(0);
  });
  it("without an AI key: warns, and still goes to review", async () => {
    const r = await run({ scanLogos: null });
    expect(r.outcome.status).toBe("in_review");
    expect(r.stage("logos").status).toBe("warn");
    expect(r.messages("logos")).toMatch(/did not run/);
  });
  it("an AI failure is a warning, not a failed pack", async () => {
    const r = await run({ scanLogos: async () => { throw new Error("overloaded"); } });
    expect(r.outcome.status).toBe("in_review");
    expect(r.messages("logos")).toMatch(/failed \(overloaded\)/);
  });
  it("caps how many frames it sends", async () => {
    let n = 0;
    await run({ scanLogos: async (images) => { n = images.length; return []; } });
    expect(n).toBeLessThanOrEqual(30);
  });
});

describe("zipOf", () => {
  it("makes a readable zip", () => expect(zipOf(goodFiles()).length).toBeGreaterThan(50));
});
