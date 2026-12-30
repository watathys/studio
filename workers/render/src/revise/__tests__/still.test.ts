import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { frameJpeg } from "../../voice/audio/ffmpeg";

const dir = mkdtempSync(join(tmpdir(), "still-"));
const video = join(dir, "blue.mp4");
const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";

beforeAll(() => {
  const made = spawnSync(ffmpeg, ["-v", "error", "-f", "lavfi", "-i", "color=blue:s=108x192:r=30:d=1", "-pix_fmt", "yuv420p", video]);
  if (made.status !== 0) throw new Error(made.stderr?.toString() ?? "no ffmpeg");
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** The colour of one pixel of a JPEG. */
function pixel(jpeg: Buffer, x: number, y: number): number[] {
  const out = spawnSync(ffmpeg, ["-v", "error", "-i", "pipe:0", "-vf", `crop=1:1:${x}:${y}:exact=1,format=rgb24`, "-f", "rawvideo", "pipe:1"], { input: jpeg });
  return [...out.stdout.subarray(0, 3)];
}

describe("frameJpeg", () => {
  it("takes one frame and boxes what was circled, inside the picture", async () => {
    const plain = await frameJpeg(video, 0.5, null);
    expect([plain[0], plain[1]]).toEqual([0xff, 0xd8]);
    const marked = await frameJpeg(video, 0.5, { x: 0.5, y: 0.5, w: 0.4, h: 0.4 });
    const [r, , b] = pixel(marked, 34, 96); // on the left edge of the box
    expect(r!).toBeGreaterThan(b!);
    const [r2, , b2] = pixel(marked, 54, 96); // the middle is left as it was
    expect(b2!).toBeGreaterThan(r2!);
  });
});
