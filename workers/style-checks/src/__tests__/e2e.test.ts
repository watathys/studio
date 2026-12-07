import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { logoCheckFindings } from "@lore/ai";
import { packZip, readPackDir } from "@lore/style-sdk/static";
import { checkSubmission } from "../pipeline";
import { directRunner } from "../sandbox";
import { fakeStore, SUB } from "./helpers";

// The real thing, end to end, with the starter style: unzip, scan, run `lore-style check` in a child process (the
// "none" sandbox: the Docker one needs Docker), judge the frames, store. Needs Chrome: set RENDER_CHROME_PATH to run it.
const starter = path.resolve(import.meta.dirname, "../../../../starters/style-starter");

describe.skipIf(!process.env.RENDER_CHROME_PATH)("end to end with the starter", () => {
  it("takes the starter from a zip to review", async () => {
    const { files } = await readPackDir(starter);
    const s = fakeStore({ archive: packZip(files), style: { slug: "paper-lanterns-starter", kind: "2d" } });
    const home = await fs.mkdtemp(path.join(os.tmpdir(), "e2e-home-"));
    const sent: string[] = [];
    const outcome = await checkSubmission(SUB, {
      store: s.store,
      sandbox: directRunner(home),
      scanLogos: async (images) => (sent.push(...images.map((i) => i.label)), []),
      logoFindings: logoCheckFindings,
      timeoutMs: 280_000,
    });
    const stages = s.saved.at(-1)!.stages;
    expect(stages.flatMap((x) => x.findings.filter((f) => f.level === "error"))).toEqual([]);
    expect(outcome.status).toBe("in_review");
    expect(outcome.pack_data?.catalog.sets.map((x) => x.id)).toEqual(["market", "kitchen", "rooftop", "station"]);
    expect(outcome.sample_paths.length).toBeGreaterThanOrEqual(30);
    expect(outcome.reference_paths).toHaveLength(4);
    expect(outcome.preview_path).toBe("cre1/sub1/out/preview.mp4");
    expect(s.uploads.get(outcome.bundle_path!)!.bytes.length).toBeGreaterThan(10_000);
    expect(sent.some((l) => l.startsWith("reference "))).toBe(true);
    await fs.rm(home, { recursive: true, force: true });
  }, 300_000);
});
