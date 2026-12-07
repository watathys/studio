import { MIX } from "@lore/shared";
import { dbToGain } from "./loudness";

export type Span = { s: number; e: number };

/** Words closer than this are one stretch of speech, so the music does not pump between them. */
export const MERGE_GAP_S = 0.3;
/** The duck starts this long before a word, so it is already down when the word begins. */
export const LOOKAHEAD_S = 0.08;
/** And stays down this long after it. */
export const HOLD_S = 0.1;
/** Time constants of the gain smoothing (dip fast, come back slowly). */
export const ATTACK_TAU_S = 0.02;
export const RELEASE_TAU_S = 0.2;

/** Merges word spans that are closer than MERGE_GAP_S. */
export function speechSpans(words: readonly Span[]): Span[] {
  const sorted = words.filter((w) => w.e > w.s).map((w) => ({ ...w })).sort((a, b) => a.s - b.s);
  const out: Span[] = [];
  for (const w of sorted) {
    const last = out.at(-1);
    if (last && w.s - last.e <= MERGE_GAP_S) last.e = Math.max(last.e, w.e);
    else out.push(w);
  }
  return out;
}

/**
 * The music's gain over time (linear, one value per sample): 1 normally, `depthDb` (-5) under speech.
 * With `circular` the clip loops: the envelope is smoothed around the loop point, so a word at frame 0 starts
 * ducking in the last fraction of a second and the level at the last sample equals the level at frame 0.
 */
export function duckEnvelope(
  words: readonly Span[],
  length: number,
  sr: number,
  opts: { depthDb?: number; circular: boolean },
): Float32Array {
  const depth = dbToGain(opts.depthDb ?? MIX.duckDb);
  const target = new Float32Array(length).fill(1);
  const mark = (from: number, to: number) => {
    for (let i = from; i < to; i++) {
      const j = opts.circular ? ((i % length) + length) % length : i;
      if (j >= 0 && j < length) target[j] = depth;
    }
  };
  for (const w of speechSpans(words)) mark(Math.floor((w.s - LOOKAHEAD_S) * sr), Math.ceil((w.e + HOLD_S) * sr));

  const attack = 1 - Math.exp(-1 / (ATTACK_TAU_S * sr));
  const release = 1 - Math.exp(-1 / (RELEASE_TAU_S * sr));
  const out = new Float32Array(length);
  let g = target[0] ?? 1;
  // One warm-up pass around the loop gives the loop point its steady state.
  for (let pass = 0; pass < (opts.circular ? 2 : 1); pass++) {
    for (let i = 0; i < length; i++) {
      const t = target[i]!;
      g += (t - g) * (t < g ? attack : release);
      out[i] = g;
    }
  }
  return out;
}
