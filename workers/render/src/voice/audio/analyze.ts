import { FRAME_S, SILENCE_DB } from "./constants";

export const frameSamples = (sr: number) => Math.round(sr * FRAME_S);

/** RMS level per 10 ms frame, in dBFS (floor -120). */
export function frameLevels(x: Float32Array, sr: number): Float32Array {
  const n = frameSamples(sr);
  const out = new Float32Array(Math.ceil(x.length / n));
  for (let f = 0; f < out.length; f++) {
    let sum = 0;
    const start = f * n;
    const end = Math.min(start + n, x.length);
    for (let i = start; i < end; i++) sum += x[i]! * x[i]!;
    const rms = Math.sqrt(sum / Math.max(end - start, 1));
    out[f] = rms > 1e-6 ? 20 * Math.log10(rms) : -120;
  }
  return out;
}

/** First frame that is not silent, or -1. */
export const firstVoicedFrame = (levels: Float32Array): number => levels.findIndex((l) => l > SILENCE_DB);

/** Last frame that is not silent, or -1. */
export function lastVoicedFrame(levels: Float32Array): number {
  for (let f = levels.length - 1; f >= 0; f--) if (levels[f]! > SILENCE_DB) return f;
  return -1;
}

/** Longest run of silent frames in [from, to), as {start, end} frame indexes (end exclusive), or null. */
export function longestSilentRun(levels: Float32Array, from: number, to: number): { start: number; end: number } | null {
  let best: { start: number; end: number } | null = null;
  let runStart = -1;
  const hi = Math.min(to, levels.length);
  for (let f = Math.max(from, 0); f <= hi; f++) {
    const silent = f < hi && levels[f]! <= SILENCE_DB;
    if (silent && runStart < 0) runStart = f;
    if (!silent && runStart >= 0) {
      if (!best || f - runStart > best.end - best.start) best = { start: runStart, end: f };
      runStart = -1;
    }
  }
  return best;
}
