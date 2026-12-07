import { describe, expect, it } from "vitest";
import { FRAME_H, FRAME_W, frozenRuns, glitchFrames, isBlack, isFlat, isTiled, isWhite, scanFrames } from "../frames";

/** Deterministic pseudo-random bytes. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

/** A "real" looking frame: smooth gradients plus blobs plus noise; different for every seed. */
function scene(seed: number): Uint8Array {
  const r = rng(seed);
  const f = new Uint8Array(FRAME_W * FRAME_H);
  const blobs = Array.from({ length: 12 }, () => ({ x: r() * FRAME_W, y: r() * FRAME_H, rad: 10 + r() * 30, v: 40 + r() * 180 }));
  for (let y = 0; y < FRAME_H; y++)
    for (let x = 0; x < FRAME_W; x++) {
      let v = 60 + (y / FRAME_H) * 80;
      for (const b of blobs) if ((x - b.x) ** 2 + (y - b.y) ** 2 < b.rad ** 2) v = b.v;
      f[y * FRAME_W + x] = Math.max(0, Math.min(255, v + (r() - 0.5) * 12));
    }
  return f;
}

const fill = (v: number) => new Uint8Array(FRAME_W * FRAME_H).fill(v);

/** `scene` shifted sideways, so neighbours differ a little like a camera move. */
const moving = (n: number) => Array.from({ length: n }, (_, i) => {
  const a = scene(1);
  const out = new Uint8Array(a.length);
  for (let y = 0; y < FRAME_H; y++) for (let x = 0; x < FRAME_W; x++) out[y * FRAME_W + x] = a[y * FRAME_W + ((x + i * 2) % FRAME_W)]!;
  return out;
});

function tiled(nx: number, ny: number, seed = 7): Uint8Array {
  const tw = FRAME_W / nx, th = FRAME_H / ny;
  const tile = scene(seed);
  const f = new Uint8Array(FRAME_W * FRAME_H);
  for (let y = 0; y < FRAME_H; y++) for (let x = 0; x < FRAME_W; x++) f[y * FRAME_W + x] = tile[(y % th) * FRAME_W + (x % tw)]!;
  return f;
}

describe("single frame checks", () => {
  it("black, white and flat frames", () => {
    expect(isBlack(fill(0))).toBe(true);
    expect(isBlack(fill(6))).toBe(true);
    expect(isWhite(fill(255))).toBe(true);
    expect(isFlat(fill(128))).toBe(true);
    expect(isBlack(scene(1))).toBe(false);
    expect(isWhite(scene(1))).toBe(false);
    expect(isFlat(scene(1))).toBe(false);
    // A dark night scene is not black: it has detail.
    const night = scene(2).map((v) => v * 0.15);
    expect(isBlack(night)).toBe(false);
  });

  it("finds a patch repeated over the whole frame", () => {
    for (const [nx, ny] of [[3, 4], [5, 6], [9, 8]] as const) expect(isTiled(tiled(nx, ny)), `${nx}x${ny}`).toBe(true);
  });

  it("does not call an ordinary scene tiled, nor a mostly flat one", () => {
    for (let seed = 1; seed <= 20; seed++) expect(isTiled(scene(seed)), `seed ${seed}`).toBe(false);
    expect(isTiled(fill(90))).toBe(false);
  });
});

describe("frozen runs", () => {
  it("finds a run of identical frames and ignores short repeats", () => {
    const a = scene(3);
    const frames = [...moving(5), ...Array.from({ length: 12 }, () => a.slice()), ...moving(3).map((f, i) => f.map((v) => (v + i * 20) & 255))];
    expect(frozenRuns(frames)).toEqual([{ start: 5, length: 12 }]);
    expect(frozenRuns([...moving(4), a, a, a, ...moving(4)])).toEqual([]);
  });
});

describe("glitchFrames (glitch_scan.py)", () => {
  it("finds a single odd frame between frames that match each other", () => {
    const frames: Uint8Array[] = moving(20);
    frames[8] = scene(99);
    expect(glitchFrames(frames)).toEqual([8]);
  });

  it("finds two odd frames in a row", () => {
    const frames: Uint8Array[] = moving(20);
    const odd = scene(98).map((v) => 255 - v); // a clearly different picture, twice
    frames[8] = odd;
    frames[9] = odd;
    expect(glitchFrames(frames)).toEqual([8, 9]);
  });

  it("does not flag fast, steady motion (a whip pan) or a plain cut", () => {
    // 12 grey-level steps per frame: every frame differs a lot from the last, but evenly.
    const fast = Array.from({ length: 20 }, (_, i) => scene(1).map((v) => (v + i * 12) & 255));
    expect(glitchFrames(fast)).toEqual([]);
    expect(glitchFrames([...moving(10), ...moving(10).map((f) => f.map((v) => 255 - v))])).toEqual([]);
  });
});

describe("scanFrames", () => {
  it("passes a moving scene", () => {
    expect(scanFrames(moving(30), { first: true })).toEqual([]);
  });

  it("flags a black frame in the middle", () => {
    const frames: Uint8Array[] = moving(20);
    frames[9] = fill(0);
    const flags = scanFrames(frames);
    // A black frame among moving ones is also a glitch (it differs from both neighbours).
    expect(flags.map((f) => f.check)).toEqual(["black", "glitch"]);
    expect(flags[0]!.message).toContain("frame 9");
  });

  it("flags white, flat and tiled frames", () => {
    const frames: Uint8Array[] = moving(30);
    frames[3] = fill(255);
    frames[10] = fill(120);
    frames[20] = tiled(3, 4);
    expect(scanFrames(frames).map((f) => f.check).sort()).toEqual(["flat", "glitch", "tiled", "white"]);
  });

  it("flags a frozen picture", () => {
    const frames = [...moving(5), ...Array.from({ length: 15 }, () => scene(9))];
    expect(scanFrames(frames).map((f) => f.check)).toEqual(["frozen"]);
    expect(scanFrames(frames, { allowHold: true })).toEqual([]);
  });

  it("checks the first three frames of a video", () => {
    const frames: Uint8Array[] = moving(30);
    frames[1] = fill(0);
    expect(scanFrames(frames, { first: true }).map((f) => f.check)).toEqual(["black", "glitch", "first-frames"]);
    // Not the first clip of a hook: the same clip gets no first-frames flag.
    expect(scanFrames(frames).map((f) => f.check)).toEqual(["black", "glitch"]);
  });

  it("flags a fade-in from black as a bad opening", () => {
    const frames = moving(30).map((f, i) => f.map((v) => v * Math.min(1, i / 14)));
    const flags = scanFrames(frames, { first: true });
    expect(flags.some((f) => f.check === "first-frames")).toBe(true);
  });

  it("reports an empty clip", () => {
    expect(scanFrames([]).map((f) => f.check)).toEqual(["empty"]);
  });
});
