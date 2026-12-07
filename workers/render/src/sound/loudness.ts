import { MIX } from "@lore/shared";

/** ITU-R BS.1770 K-weighting at 48 kHz: a high shelf, then a high-pass. */
const SHELF = { b: [1.53512485958697, -2.69169618940638, 1.19839281085285], a: [1, -1.69065929318241, 0.73248077421585] };
const HIGHPASS = { b: [1, -2, 1], a: [1, -1.99004745483398, 0.99007225036621] };

function biquad(x: Float32Array, c: { b: number[]; a: number[] }): Float32Array {
  const out = new Float32Array(x.length);
  const [b0, b1, b2] = c.b as [number, number, number];
  const [, a1, a2] = c.a as [number, number, number];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    out[i] = y;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
  }
  return out;
}

const BLOCK_S = 0.1;
const ABS_GATE = -70;
const REL_GATE = -10;
/** What "silence" measures as. */
export const SILENT_LUFS = -120;

const toLufs = (meanSquare: number) => (meanSquare > 0 ? -0.691 + 10 * Math.log10(meanSquare) : SILENT_LUFS);

/**
 * Gated loudness in LUFS (BS.1770 K-weighting, absolute gate -70, relative gate -10). Blocks are 100 ms with no
 * overlap, so a 0.3 s door chime still measures. Only differences between two measurements are used (LU).
 * Input is 48 kHz mono.
 */
export function measureLufs(x: Float32Array, sr: number = MIX.sampleRate): number {
  if (sr !== 48_000) throw new Error("loudness is calibrated for 48 kHz");
  const k = biquad(biquad(x, SHELF), HIGHPASS);
  const n = Math.round(BLOCK_S * sr);
  const blocks: number[] = [];
  for (let start = 0; start < k.length; start += n) {
    const end = Math.min(start + n, k.length);
    // A short tail is left out, unless it is all there is (a very short sound).
    if (end - start < n / 2 && blocks.length > 0) break;
    let sum = 0;
    for (let i = start; i < end; i++) sum += k[i]! * k[i]!;
    blocks.push(sum / (end - start));
  }
  const loud = blocks.filter((z) => toLufs(z) > ABS_GATE);
  if (loud.length === 0) return SILENT_LUFS;
  const gate = toLufs(loud.reduce((a, z) => a + z, 0) / loud.length) + REL_GATE;
  const kept = loud.filter((z) => toLufs(z) > gate);
  return toLufs(kept.reduce((a, z) => a + z, 0) / kept.length);
}

export const dbToGain = (db: number) => 10 ** (db / 20);
export const gainToDb = (g: number) => 20 * Math.log10(Math.max(g, 1e-9));

export function peakOf(x: Float32Array): number {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]!));
  return p;
}

export function scaleInPlace(x: Float32Array, g: number): Float32Array {
  for (let i = 0; i < x.length; i++) x[i] = x[i]! * g;
  return x;
}
