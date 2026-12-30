import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { FilmEvent } from "@lore/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FFMPEG, probeVideo, run } from "../../render/media";
import { cutFilm, findStart, scenesOf } from "../cut";

const ev = (at: FilmEvent["at"], ms: number, scene?: string): FilmEvent => ({ at, ms, ...(scene ? { scene } : {}), box: at === "click" ? [1, 2, 3, 4] : null });

describe("scenesOf", () => {
  it("starts a scene when its page is there, and counts its events from then", () => {
    const [a] = scenesOf([ev("marker", 0), ev("scene", 0, "a"), ev("open", 1200, "a"), ev("click", 2000, "a"), ev("end", 5000)]);
    expect(a).toEqual({ scene: "a", from: 1.2, to: 4.9, events: [{ at: "click", ms: 800, box: [1, 2, 3, 4] }] });
  });
  it("leaves out a scene in which nothing it needed was there, or that is over at once", () => {
    expect(scenesOf([ev("scene", 0, "a"), ev("missed", 500, "a"), ev("end", 5000)])).toEqual([]);
    expect(scenesOf([ev("scene", 0, "a"), ev("end", 900)])).toEqual([]);
  });
  it("leaves out a scene that was never finished", () => {
    expect(scenesOf([ev("scene", 0, "a"), ev("click", 500, "a")])).toEqual([]);
  });
});

describe("cutFilm", () => {
  const LAYOUT = { width: 320, height: 200, tabBar: 20 };
  let dir: string;
  let film: string;
  beforeAll(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "cut-"));
    film = path.join(dir, "film.mp4");
    // 1 s of page, 0.6 s of marker, 4 s of page; the browser's tab bar above it all along.
    const part = (color: string, s: number) => ["-f", "lavfi", "-t", String(s), "-i", `color=c=${color}:s=320x200:r=30`];
    await run(FFMPEG, ["-y", "-v", "error", ...part("white", 1), ...part("0xFF00FF", 0.6), ...part("0x2060A0", 4), "-filter_complex", "[0][1][2]concat=n=3,pad=320:220:0:20:color=black", "-pix_fmt", "yuv420p", film]);
  });
  afterAll(() => fs.rm(dir, { recursive: true, force: true }));

  it("finds the moment the marker is gone", async () => {
    expect(await findStart(film, LAYOUT)).toBeCloseTo(1.6, 1);
  });
  it("cuts one clip per scene without the tab bar or the marker", async () => {
    const out = await cutFilm(film, [ev("marker", 0), ev("scene", 0, "a"), ev("click", 300, "a"), ev("scene", 2000, "b"), ev("end", 3900)], LAYOUT, path.join(dir, "clips"));
    expect(out.map((c) => [c.scene, Math.round(c.seconds), c.stills.length])).toEqual([["a", 2, 2], ["b", 2, 2]]);
    expect(await probeVideo(out[0]!.video)).toMatchObject({ width: 320, height: 200, audio: null });
  });
  it("refuses a film without a marker or of another size", async () => {
    await expect(findStart(film, { ...LAYOUT, height: 10, tabBar: 0 })).rejects.toThrow(/no start marker/);
    await expect(cutFilm(film, [], { ...LAYOUT, width: 300 }, dir)).rejects.toThrow(/not the size/);
  });
});
