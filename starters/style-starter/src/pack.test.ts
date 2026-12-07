import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HOOK_LETTERS, sampleShotLists, structuralProblems, validateShotList } from "@lore/style-sdk";
import { checkPack } from "@lore/style-sdk/node";
import { MAX_PACK_BYTES, packZip, readPackDir, safeUnzip, scanPack } from "@lore/style-sdk/static";
import pack from "./pack";

const root = path.resolve(import.meta.dirname, "..");
const samples = sampleShotLists({ catalog: pack.catalog, heldProps: pack.heldProps, worldProps: pack.worldProps });

describe("the style", () => {
  it("has a catalog the planner can read", () => {
    for (const [category, list] of Object.entries(pack.catalog)) {
      const ids = list.map((e: { id: string }) => e.id);
      expect(new Set(ids).size, `${category} ids are unique`).toBe(ids.length);
    }
    expect(pack.guideMd.length).toBeGreaterThan(80);
  });

  it("has the three sample ShotLists, all valid for this catalog", () => {
    expect(samples.map((s) => s.id)).toEqual(["story", "how-to", "crowd-and-props"]);
    for (const s of samples) {
      expect(structuralProblems(s.shotList, pack.catalog), s.id).toEqual([]);
      expect(validateShotList(s.shotList, { catalog: pack.catalog }).filter((e) => e.rule === "unknown-id"), s.id).toEqual([]);
      for (const h of HOOK_LETTERS) expect(s.shotList.hookLength[h]).toBeGreaterThan(0);
    }
  });

  it("uses every set, character, prop and crowd across the samples", () => {
    const used = new Set<string>();
    for (const s of samples) for (const shot of s.shotList.shots) {
      used.add(shot.set);
      for (const c of shot.cast) { used.add(c.char); if (c.holds) used.add(c.holds); }
      for (const p of shot.props ?? []) used.add(p.id);
      if (shot.crowd) used.add(shot.crowd);
    }
    const all = [...pack.catalog.sets, ...pack.catalog.characters, ...pack.catalog.props, ...pack.catalog.crowds].map((e) => e.id);
    expect(all.filter((id) => !used.has(id))).toEqual([]);
  });
});

describe("the upload", () => {
  it("packs into a zip that the upload accepts, with no scan errors", async () => {
    const { files } = await readPackDir(root);
    expect(files.map((f) => f.path)).toEqual(expect.arrayContaining(["lore-style.json", "src/pack.tsx", "references/market.png"]));
    expect(files.some((f) => f.path.startsWith("node_modules/"))).toBe(false);
    const zip = packZip(files);
    expect(zip.length).toBeLessThan(MAX_PACK_BYTES);
    const unzipped = safeUnzip(zip);
    expect(unzipped.ok).toBe(true);
    if (unzipped.ok) expect(scanPack(unzipped.files).findings.filter((f) => f.level === "error")).toEqual([]);
  });
});

// This is the check that runs when you upload: build the style, render the 3 sample ShotLists in headless Chrome and
// look at the frames. Slow (about a minute). Set LORE_SKIP_RENDER=1 to skip it while you work on something else, and
// RENDER_CHROME_PATH to use a Chrome you already have.
describe("the render", () => {
  it.skipIf(!!process.env.LORE_SKIP_RENDER)("passes every upload check and renders 3 sample ShotLists", async () => {
    const out = await fs.mkdtemp(path.join(os.tmpdir(), "lore-style-"));
    const result = await checkPack({ srcDir: root, outDir: out, scale: 0.25 });
    const problems = result.stages.flatMap((s) => s.findings.filter((f) => f.level === "error").map((f) => `${s.name}: ${f.where ?? ""} ${f.message}`));
    expect(problems).toEqual([]);
    expect(result.ok).toBe(true);
    expect(new Set(result.stills.map((s) => s.sample))).toEqual(new Set(["story", "how-to", "crowd-and-props"]));
    expect(result.stills.length).toBeGreaterThanOrEqual(30);
    await fs.rm(out, { recursive: true, force: true });
  }, 300_000);
});
