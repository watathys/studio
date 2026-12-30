import { FPS, type QaFlag } from "@lore/shared";

/**
 * Frame checks, ported from the reference engine's glitch_scan and short_qa ideas and working on small grey frames
 * (135 x 240, one byte per pixel). All pure: a frame is a Uint8Array.
 *
 * What they look for, all things that go wrong with GPU rendering and 3D scenes:
 *  - a black or white frame (a lost WebGL context, a texture that did not load, a flash),
 *  - a flat frame of any colour (the scene did not draw),
 *  - a frozen run (the same picture for many frames: the page stopped updating),
 *  - a tiled frame (one small patch repeated over the whole frame: a broken texture atlas),
 *  - a glitch: one or two frames that differ from both neighbours while the neighbours match each other.
 *
 * Black, white, frozen and glitch follow the user's own scripts (`short_qa.py`, `glitch_scan.py` of the old engine);
 * tiled is new.
 */
export const FRAME_W = 135;
export const FRAME_H = 240;

export const LIMITS = {
  /** Mean grey below this, with almost no variation: black. (0-255) */
  black: 10,
  /** Mean grey above this: white. */
  white: 248,
  /** A frame whose grey levels vary less than this (std dev) is flat. */
  flatStd: 2.5,
  /** Mean absolute difference below this between neighbours = the same picture (short_qa.py: diff < 0.02). */
  sameMad: 0.02,
  /** Frames in a row that are the same before it counts as frozen (short_qa.py: 12 frames). */
  frozenRun: 12,
  /** glitch_scan.py: a frame differs from both neighbours by more than this (grey levels) ... */
  glitchMin: 6,
  /** ... and by more than this many times as much as the neighbours differ from each other. */
  glitchRatio: 4,
  /** A tile counts as a copy of the first when its mean absolute difference is below this. */
  tileMad: 2,
  /** Share of the other tiles that must be copies for the frame to count as tiled. */
  tileShare: 0.75,
  /** The first tile must have real detail, or a flat sky would "tile". */
  tileDetailStd: 8,
  /** Frames among the first three that are bad before the start is flagged. */
  firstFrames: 3,
} as const;

export function stats(frame: Uint8Array): { mean: number; std: number } {
  let sum = 0;
  for (let i = 0; i < frame.length; i++) sum += frame[i]!;
  const mean = sum / frame.length;
  let sq = 0;
  for (let i = 0; i < frame.length; i++) {
    const d = frame[i]! - mean;
    sq += d * d;
  }
  return { mean, std: Math.sqrt(sq / frame.length) };
}

export const isBlack = (f: Uint8Array) => {
  const s = stats(f);
  return s.mean < LIMITS.black && s.std < 8;
};
export const isWhite = (f: Uint8Array) => {
  const s = stats(f);
  return s.mean > LIMITS.white && s.std < 8;
};
/** Flat but neither black nor white: one colour all over. */
export const isFlat = (f: Uint8Array) => {
  const s = stats(f);
  return s.std < LIMITS.flatStd && s.mean >= LIMITS.black && s.mean <= LIMITS.white;
};

/** Mean absolute difference between two frames of the same size. */
export function mad(a: Uint8Array, b: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i]! - b[i]!);
  return sum / a.length;
}

/** Runs of identical frames: [firstIndex, length], for runs of at least `minRun`. */
export function frozenRuns(frames: Uint8Array[], minRun: number = LIMITS.frozenRun): { start: number; length: number }[] {
  const runs: { start: number; length: number }[] = [];
  let start = 0;
  for (let i = 1; i <= frames.length; i++) {
    const same = i < frames.length && mad(frames[i - 1]!, frames[i]!) < LIMITS.sameMad;
    if (same) continue;
    const length = i - start;
    if (length >= minRun) runs.push({ start, length });
    start = i;
  }
  return runs;
}

/**
 * Port of glitch_scan.py: indices of single bad frames (and pairs) that differ from BOTH neighbours while the
 * neighbours match each other. Also finds them inside whip pans, where every frame differs a lot from the last but
 * the frames either side of a good one still look alike.
 */
export function glitchFrames(frames: Uint8Array[], ratio: number = LIMITS.glitchRatio): number[] {
  const bad = new Set<number>();
  const d = (a: number, b: number) => mad(frames[a]!, frames[b]!);
  for (let i = 1; i < frames.length - 1; i++) {
    const a = d(i, i - 1);
    const b = d(i, i + 1);
    const lo = Math.min(a, b);
    if (lo > LIMITS.glitchMin && lo > ratio * (d(i - 1, i + 1) + 1)) bad.add(i);
  }
  for (let i = 1; i < frames.length - 2; i++) {
    const a = d(i, i - 1);
    const b = d(i + 1, i + 2);
    const lo = Math.min(a, b);
    if (lo > LIMITS.glitchMin && lo > ratio * (d(i - 1, i + 2) + 1) && d(i, i + 1) < lo) {
      bad.add(i);
      bad.add(i + 1);
    }
  }
  return [...bad].sort((x, y) => x - y);
}

const TILE_COLUMNS = [1, 3, 5, 9];
const TILE_ROWS = [1, 2, 3, 4, 5, 6, 8, 10, 12];

/**
 * True when the frame is one small patch repeated in a grid. Tries the grids that divide the frame exactly (3x2 up to
 * 9x12 tiles) and asks whether most tiles are copies of the first one. Real scenes are never that regular.
 */
export function isTiled(frame: Uint8Array, w = FRAME_W, h = FRAME_H): boolean {
  for (const nx of TILE_COLUMNS) {
    for (const ny of TILE_ROWS) {
      if (nx * ny < 4 || w % nx || h % ny) continue;
      const tw = w / nx;
      const th = h / ny;
      if (tw < 8 || th < 8) continue;
      if (tileDetail(frame, w, tw, th) < LIMITS.tileDetailStd) continue;
      let copies = 0;
      for (let ty = 0; ty < ny; ty++) {
        for (let tx = 0; tx < nx; tx++) {
          if (tx === 0 && ty === 0) continue;
          if (tileDiff(frame, w, tw, th, tx * tw, ty * th) < LIMITS.tileMad) copies++;
        }
      }
      if (copies / (nx * ny - 1) >= LIMITS.tileShare) return true;
    }
  }
  return false;
}

function tileDetail(frame: Uint8Array, w: number, tw: number, th: number): number {
  let sum = 0;
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) sum += frame[y * w + x]!;
  const mean = sum / (tw * th);
  let sq = 0;
  for (let y = 0; y < th; y++)
    for (let x = 0; x < tw; x++) {
      const d = frame[y * w + x]! - mean;
      sq += d * d;
    }
  return Math.sqrt(sq / (tw * th));
}

function tileDiff(frame: Uint8Array, w: number, tw: number, th: number, ox: number, oy: number): number {
  let sum = 0;
  for (let y = 0; y < th; y++)
    for (let x = 0; x < tw; x++) sum += Math.abs(frame[y * w + x]! - frame[(oy + y) * w + ox + x]!);
  return sum / (tw * th);
}

export type ScanOptions = {
  /** The clip starts the video (the first shot of a hook): its first three frames must be good and visible at once. */
  first?: boolean;
  /** Pictures a second, when it is more than the usual 30. */
  fps?: number;
  /** Do not look for frozen runs (a locked-off shot of a still scene may legitimately hold). */
  allowHold?: boolean;
};

const range = (a: number, b: number) => (a === b ? `frame ${a}` : `frames ${a}-${b}`);

/** Everything wrong with one clip's frames, as flags. An empty list means the clip is fine. */
export function scanFrames(frames: Uint8Array[], opts: ScanOptions = {}): QaFlag[] {
  const flags: QaFlag[] = [];
  if (frames.length === 0) return [{ check: "empty", message: "the clip has no frames" }];

  const bad = { black: [] as number[], white: [] as number[], flat: [] as number[], tiled: [] as number[] };
  frames.forEach((f, i) => {
    if (isBlack(f)) bad.black.push(i);
    else if (isWhite(f)) bad.white.push(i);
    else if (isFlat(f)) bad.flat.push(i);
    else if (isTiled(f)) bad.tiled.push(i);
  });
  const span = (xs: number[]) => range(xs[0]!, xs[xs.length - 1]!);
  if (bad.black.length) flags.push({ check: "black", message: `${bad.black.length} black frame(s), ${span(bad.black)}` });
  if (bad.white.length) flags.push({ check: "white", message: `${bad.white.length} white frame(s), ${span(bad.white)}` });
  if (bad.flat.length) flags.push({ check: "flat", message: `${bad.flat.length} flat single-colour frame(s), ${span(bad.flat)}` });
  if (bad.tiled.length) flags.push({ check: "tiled", message: `${bad.tiled.length} tiled-texture frame(s), ${span(bad.tiled)}` });

  if (!opts.allowHold) {
    for (const run of frozenRuns(frames, Math.round((LIMITS.frozenRun * (opts.fps ?? FPS)) / FPS))) {
      flags.push({ check: "frozen", message: `frozen picture for ${run.length} frames, ${range(run.start, run.start + run.length - 1)}` });
    }
  }

  const glitches = glitchFrames(frames);
  if (glitches.length) flags.push({ check: "glitch", message: `${glitches.length} glitch frame(s) that differ from both neighbours: frame ${glitches.join(", ")}` });

  if (opts.first) {
    const head = frames.slice(0, LIMITS.firstFrames);
    const nonBad = (f: Uint8Array) => !isBlack(f) && !isWhite(f) && !isFlat(f) && !isTiled(f);
    const badHead = head.filter((f) => !nonBad(f)).length;
    // A video must open on a picture, not on a fade from black: the hook word is spoken on frame 0.
    const settled = stats(frames[Math.min(frames.length - 1, 12)]!);
    const first = stats(frames[0]!);
    const fadeIn = settled.mean > 30 && first.mean < settled.mean * 0.5;
    if (badHead > 0 || fadeIn) {
      flags.push({
        check: "first-frames",
        message: fadeIn && badHead === 0 ? "the video opens on a fade-in instead of a picture" : `${badHead} of the first ${head.length} frames are black, white, flat or tiled`,
      });
    }
  }
  return flags;
}
