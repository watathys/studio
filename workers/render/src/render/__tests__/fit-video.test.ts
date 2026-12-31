import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FFMPEG, fitVideo, probeVideo, run } from "../media";

describe("a video that storage would refuse", () => {
  let dir = "";
  let video = "";
  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "fit-"));
    video = path.join(dir, "film.mp4");
    // Noise, like thick paint, hardly compresses.
    await run(FFMPEG, ["-v", "error", "-f", "lavfi", "-i", "nullsrc=s=270x480:r=30:d=2,geq=random(1)*255:128:128", "-f", "lavfi", "-i", "sine=d=2", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "16", "-pix_fmt", "yuv420p", "-c:a", "aac", video]);
  });
  afterEach(() => fs.rm(dir, { recursive: true, force: true }));

  it("is used as it is when it is small enough", async () => {
    expect(await fitVideo(video, 1024 ** 3)).toBe(video);
  });

  it("gets a copy that fits, with every frame and its sound, and leaves the original alone", async () => {
    const before = (await fs.stat(video)).size;
    const max = Math.round(before / 4);
    const fitted = await fitVideo(video, max);
    expect(fitted).not.toBe(video);
    expect((await fs.stat(fitted)).size).toBeLessThanOrEqual(max);
    expect((await fs.stat(video)).size).toBe(before);
    expect(await probeVideo(fitted)).toMatchObject({ frames: 60, width: 270, height: 480, fps: 30, audio: { codec: "aac" } });
    expect((await fs.readdir(dir)).sort()).toEqual(["film.fit.mp4", "film.mp4"]);
  });

  it("says so when no copy can be that small", async () => {
    await expect(fitVideo(video, 2000)).rejects.toThrow("too long");
  });
});
