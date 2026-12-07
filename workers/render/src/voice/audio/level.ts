import type { AlignedWord } from "@lore/ai";
import { frameLevels, frameSamples } from "./analyze";
import { GAIN_MAX_DB, GAIN_MIN_DB, GAIN_RAMP_S, PEAK_LIMIT, SILENCE_DB } from "./constants";

export type SentenceSpan = { sentence: number; start: number; end: number };

/** Sample span of each sentence, from its first word's start to its last word's end. */
export function sentenceSpans(words: readonly AlignedWord[], sr: number): SentenceSpan[] {
  const spans = new Map<number, SentenceSpan>();
  for (const w of words) {
    const s = spans.get(w.sentence);
    if (!s) spans.set(w.sentence, { sentence: w.sentence, start: Math.round(w.s * sr), end: Math.round(w.e * sr) });
    else s.end = Math.max(s.end, Math.round(w.e * sr));
  }
  return [...spans.values()].sort((a, b) => a.start - b.start);
}

/** Loudness of a sample range: mean power of its non-silent 10 ms frames, in dBFS. null if it is all silence. */
export function activeLoudnessDb(x: Float32Array, sr: number, start: number, end: number): number | null {
  const levels = frameLevels(x.subarray(Math.max(0, start), Math.min(x.length, end)), sr);
  const active = [...levels].filter((l) => l > SILENCE_DB);
  if (active.length === 0) return null;
  const power = active.reduce((p, l) => p + 10 ** (l / 10), 0) / active.length;
  return 10 * Math.log10(power);
}

export const median = (values: readonly number[]): number => {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

export const clampGainDb = (db: number) => Math.min(GAIN_MAX_DB, Math.max(GAIN_MIN_DB, db));

export type LevelResult = {
  samples: Float32Array;
  /** Median sentence loudness before leveling (dBFS). Hooks level to the body's. */
  medianDb: number;
  /** The gain applied to each sentence (dB). */
  gainsDb: number[];
};

/**
 * Levels each sentence to `targetDb` (default: this part's median sentence
 * loudness), clamped to -4..+6 dB, with short ramps at sentence boundaries.
 */
export function levelSentences(x: Float32Array, sr: number, words: readonly AlignedWord[], targetDb?: number): LevelResult {
  const spans = sentenceSpans(words, sr);
  const loud = spans.map((s) => activeLoudnessDb(x, sr, s.start, s.end));
  const known = loud.filter((l): l is number => l !== null);
  if (known.length === 0) return { samples: x, medianDb: -120, gainsDb: spans.map(() => 0) };

  const medianDb = median(known);
  const target = targetDb ?? medianDb;
  const gainsDb = loud.map((l) => (l === null ? 0 : clampGainDb(target - l)));
  const amp = gainsDb.map((g) => 10 ** (g / 20));

  // Gain is constant inside a sentence and ramps across the middle of each pause.
  const out = new Float32Array(x.length);
  const ramp = Math.max(1, Math.round(GAIN_RAMP_S * sr));
  const bounds = spans.slice(1).map((s, i) => Math.round((spans[i]!.end + s.start) / 2));
  let seg = 0; // first boundary whose ramp has not finished yet
  for (let i = 0; i < x.length; i++) {
    while (seg < bounds.length && i >= bounds[seg]! + ramp / 2) seg++;
    let g = amp[seg]!;
    const b = bounds[seg];
    if (b !== undefined && i >= b - ramp / 2) g += (amp[seg + 1]! - amp[seg]!) * ((i - (b - ramp / 2)) / ramp);
    out[i] = x[i]! * g;
  }

  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak > PEAK_LIMIT) for (let i = 0; i < out.length; i++) out[i] = out[i]! * (PEAK_LIMIT / peak);

  return { samples: out, medianDb, gainsDb };
}
