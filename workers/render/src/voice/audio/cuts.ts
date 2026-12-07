import type { AlignedWord } from "@lore/ai";
import { frameSamples, longestSilentRun } from "./analyze";
import {
  ELLIPSIS_BEAT_S,
  FRAME_S,
  PAUSE_CAP_S,
  PUNCH_BEAT_S,
  PUNCH_MAX_WORDS,
} from "./constants";

/** A stretch of samples to remove: [start, end). */
export type Cut = { start: number; end: number };

/** How long the pause after word `i` may be: 0.22 s, or a longer beat before a punch line or after an ellipsis. */
export function allowedPause(words: readonly AlignedWord[], i: number): number {
  const word = words[i]!;
  if (/(\.{3}|\u2026)["')\u201d\u2019]*$/.test(word.w)) return ELLIPSIS_BEAT_S;

  const next = words[i + 1];
  if (next && next.sentence !== word.sentence) {
    const nextLen = words.filter((w) => w.sentence === next.sentence).length;
    const prevLen = words.filter((w) => w.sentence === word.sentence).length;
    if (nextLen <= PUNCH_MAX_WORDS && prevLen > PUNCH_MAX_WORDS) return PUNCH_BEAT_S;
  }
  return PAUSE_CAP_S;
}

/**
 * Where to shorten pauses. Only truly silent audio is removed (found by
 * scanning levels, not trusting the model's timings alone), and the cut sits in
 * the middle of the silence so no speech or breath is clipped.
 */
export function planPauseCuts(levels: Float32Array, sr: number, words: readonly AlignedWord[]): Cut[] {
  const fs = frameSamples(sr);
  const cuts: Cut[] = [];

  for (let i = 0; i < words.length - 1; i++) {
    const allowed = allowedPause(words, i);
    const gap = words[i + 1]!.s - words[i]!.e;
    if (gap <= allowed + FRAME_S) continue;

    const from = Math.floor((words[i]!.e - 0.05) / FRAME_S);
    const to = Math.ceil((words[i + 1]!.s + 0.05) / FRAME_S);
    const run = longestSilentRun(levels, from, to);
    if (!run) continue;

    const keepFrames = Math.round(allowed / FRAME_S);
    const runFrames = run.end - run.start;
    if (runFrames <= keepFrames) continue;
    const half = Math.floor(keepFrames / 2);
    const start = (run.start + half) * fs;
    const end = (run.end - (keepFrames - half)) * fs;
    const prev = cuts.at(-1);
    if (end > start && (!prev || start >= prev.end)) cuts.push({ start, end });
  }
  return cuts;
}

/** Sample position after the cuts are removed. */
export function remapSample(p: number, cuts: readonly Cut[]): number {
  let removed = 0;
  for (const c of cuts) removed += Math.max(0, Math.min(p, c.end) - c.start);
  return p - removed;
}

/** Seconds after the cuts are removed. */
export const remapTime = (t: number, sr: number, cuts: readonly Cut[]): number => remapSample(t * sr, cuts) / sr;

const JOINT_FADE_S = 0.003;

/** Removes the cuts, with a 3 ms fade at each joint so there are no clicks. */
export function applyCuts(x: Float32Array, cuts: readonly Cut[], sr: number): Float32Array {
  const fade = Math.round(JOINT_FADE_S * sr);
  const pieces: Float32Array[] = [];
  let pos = 0;
  cuts.forEach((c, k) => {
    const piece = x.slice(pos, c.start);
    if (k > 0) fadeEdge(piece, "in", fade);
    fadeEdge(piece, "out", fade);
    pieces.push(piece);
    pos = c.end;
  });
  const tail = x.slice(pos);
  if (cuts.length > 0) fadeEdge(tail, "in", fade);
  pieces.push(tail);

  const out = new Float32Array(pieces.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of pieces) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

function fadeEdge(x: Float32Array, edge: "in" | "out", n: number) {
  const len = Math.min(n, x.length);
  for (let i = 0; i < len; i++) {
    const g = i / len;
    if (edge === "in") x[i] = x[i]! * g;
    else x[x.length - 1 - i] = x[x.length - 1 - i]! * g;
  }
}
