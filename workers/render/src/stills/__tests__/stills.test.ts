import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { STILLS_MANIFEST, StillsManifestSchema, type ShotList } from "@lore/shared";
import { validShotList } from "@lore/shared/fixtures";
import { describe, expect, it } from "vitest";
import { planSheets, stillTargets } from "../plan-stills";
import { runNextStillsJob, type StillsStore } from "../run-stills-job";
import { buildContactSheet } from "../sheets";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
const ffmpegIt = it.skipIf(!hasFfmpeg);

/** Writes a plain-colour 540 x 960 jpg with ffmpeg. */
async function colorJpg(file: string, color = "orange") {
  const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${color}:s=540x960`, "-frames:v", "1", file]);
  if (r.status !== 0) throw new Error(String(r.stderr));
}

/** Width and height from a jpg's start-of-frame marker. */
async function jpgSize(file: string) {
  const b = await fs.readFile(file);
  let i = 2;
  while (i < b.length) {
    const marker = b[i + 1]!;
    const length = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    i += 2 + length;
  }
  throw new Error("no SOF marker");
}

describe("stillTargets", () => {
  const targets = stillTargets(validShotList());

  it("is one still per shot: hooks A-E in order, then the body", () => {
    expect(targets).toHaveLength(25);
    expect(targets.slice(0, 3).map((t) => t.shotId)).toEqual(["A1", "A2", "A3"]);
    expect(targets.slice(12, 15).map((t) => t.shotId)).toEqual(["E1", "E2", "E3"]);
    expect(targets.slice(15).map((t) => t.shotId)).toEqual(Array.from({ length: 10 }, (_, i) => `b${i + 1}`));
  });

  it("renders each hook shot in its own hook, and body shots in hook A", () => {
    expect(targets.find((t) => t.shotId === "C2")!.hook).toBe("C");
    expect(targets.filter((t) => t.part === "body").every((t) => t.hook === "A")).toBe(true);
  });

  it("takes the middle frame of each shot (body frames start after the hook)", () => {
    expect(targets.find((t) => t.shotId === "A1")!.frame).toBe(15); // 0 s - 1 s at 30 fps
    expect(targets.find((t) => t.shotId === "A3")!.frame).toBe(75);
    expect(targets.find((t) => t.shotId === "b1")!.frame).toBe(90 + 15); // hook A is 90 frames
    expect(targets.find((t) => t.shotId === "b9")!.frame).toBe(90 + 270); // 8 s - 10 s
  });

  it("uses a hook's own length for body offsets when only the hook length differs", () => {
    const list: ShotList = { ...validShotList(), hookLength: { A: 60, B: 90, C: 90, D: 90, E: 90 }, shots: validShotList().shots.map((s) => (s.part === "hook_A" ? { ...s, end: s.start + 2 / 3 } : s)) };
    expect(stillTargets(list).find((t) => t.shotId === "b1")!.frame).toBe(60 + 15);
  });
});

describe("planSheets", () => {
  const targets = stillTargets(validShotList());

  it("splits 25 shots over sheets of 15", () => {
    const pages = planSheets(targets);
    expect(pages.map((p) => [p.file, p.tiles.length, p.columns])).toEqual([
      ["sheet-1.jpg", 15, 5],
      ["sheet-2.jpg", 10, 5],
    ]);
    expect(pages[0]!.tiles[0]).toEqual({ shot_id: "A1", part: "hook_A", frame: 15 });
    expect(pages[1]!.tiles.at(-1)!.shot_id).toBe("b10");
  });

  it("makes a manifest the planner can read", () => {
    expect(StillsManifestSchema.safeParse({ pages: planSheets(targets) }).success).toBe(true);
  });
});

describe("buildContactSheet", () => {
  ffmpegIt("tiles stills 5 per row at 270 x 480", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "sheet-test-"));
    try {
      const files = await Promise.all(Array.from({ length: 7 }, async (_, i) => {
        const f = path.join(dir, `s${i}.jpg`);
        await colorJpg(f);
        return f;
      }));
      const out = path.join(dir, "sheet.jpg");
      await buildContactSheet(files, 5, out);
      expect(await jpgSize(out)).toEqual({ width: 5 * 270, height: 2 * 480 });
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  ffmpegIt("works for a single still", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "sheet-test-"));
    try {
      const f = path.join(dir, "one.jpg");
      await colorJpg(f);
      const out = path.join(dir, "sheet.jpg");
      await buildContactSheet([f], 5, out);
      expect(await jpgSize(out)).toEqual({ width: 270, height: 480 });
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it("refuses an empty list", async () => {
    await expect(buildContactSheet([], 5, path.join(os.tmpdir(), "x.jpg"))).rejects.toThrow(/no stills/);
  });
});

function fakeStore(over: Partial<StillsStore> = {}) {
  const uploads: { path: string; type: string; size: number }[] = [];
  const progress: number[] = [];
  let finished: Parameters<StillsStore["finish"]>[1] | undefined;
  let manifest: unknown;
  const store: StillsStore = {
    claimNext: async () => ({ renderId: "r1", projectId: "p1", version: 3 }),
    loadShotList: async () => validShotList(),
    signFootage: async (paths) => Object.fromEntries(paths.map((p) => [p, `https://files.test/${p}`])),
    upload: async (p, body, type) => {
      uploads.push({ path: p, type, size: body.length });
      if (p.endsWith(STILLS_MANIFEST)) manifest = JSON.parse(String(body));
    },
    setProgress: async (_id, p) => void progress.push(p),
    finish: async (_id, outcome) => void (finished = outcome),
    ...over,
  };
  return { store, uploads, progress, finished: () => finished, manifest: () => manifest };
}

const fakeRender: NonNullable<Parameters<typeof runNextStillsJob>[0]["render"]> = async (_list, targets, dir, onProgress) => {
  const files = new Map<string, string>();
  for (const [i, t] of targets.entries()) {
    const f = path.join(dir, `${t.shotId}.jpg`);
    await colorJpg(f, ["orange", "teal", "purple"][i % 3]);
    files.set(t.shotId, f);
    onProgress(Math.round(((i + 1) / targets.length) * 100));
  }
  return files;
};

describe("runNextStillsJob", () => {
  it("returns false when nothing is queued", async () => {
    const t = fakeStore({ claimNext: async () => null });
    expect(await runNextStillsJob({ store: t.store })).toBe(false);
    expect(t.finished()).toBeUndefined();
  });

  ffmpegIt("renders, tiles, uploads stills + sheets + manifest, and finishes with the folder", async () => {
    const t = fakeStore();
    expect(await runNextStillsJob({ store: t.store, render: fakeRender })).toBe(true);

    const paths = t.uploads.map((u) => u.path);
    expect(paths).toContain("p1/stills/v3/sheet-1.jpg");
    expect(paths).toContain("p1/stills/v3/sheet-2.jpg");
    expect(paths).toContain("p1/stills/v3/A1.jpg");
    expect(paths).toContain("p1/stills/v3/b10.jpg");
    expect(paths.at(-1)).toBe("p1/stills/v3/manifest.json"); // last: the folder is complete
    expect(t.uploads.filter((u) => u.path.endsWith(".jpg")).every((u) => u.type === "image/jpeg" && u.size > 100)).toBe(true);
    expect(StillsManifestSchema.parse(t.manifest()).pages).toHaveLength(2);
    expect(t.finished()).toEqual({ status: "succeeded", path: "p1/stills/v3" });
    expect(t.progress.at(-1)).toBeLessThanOrEqual(95);
  });

  it("marks the render failed with the reason, and rethrows", async () => {
    const t = fakeStore();
    await expect(runNextStillsJob({ store: t.store, render: async () => Promise.reject(new Error("Chrome crashed")) })).rejects.toThrow(/Chrome crashed/);
    expect(t.finished()).toEqual({ status: "failed", error: "Chrome crashed" });
    expect(t.uploads).toEqual([]);
  });

  it("fails when the stored shot list is not a valid ShotList", async () => {
    const t = fakeStore({ loadShotList: async () => ({ nope: true }) });
    await expect(runNextStillsJob({ store: t.store, render: fakeRender })).rejects.toThrow();
    expect(t.finished()).toMatchObject({ status: "failed" });
  });
});
