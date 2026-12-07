import { frameLevels, frameSamples, longestSilentRun } from "../voice/audio/analyze";
import { FPS, FRAME_S, SAMPLE_RATE } from "../voice/audio/constants";

/** A spoken word in seconds from the start of its part. */
export type SpliceWord = { w: string; s: number; e: number };

/** Why a line could not be spliced in. The message is for the user, so it names the problem in plain words. */
export class SpliceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpliceError";
  }
}

/**
 * A line's new speech, ready to place: the lead-in trimmed to 10 ms before the first word, long pauses inside it
 * shortened, every sentence levelled (that is `processPart`'s job), cut at the last sound.
 * `words` are in seconds from the first sample.
 */
export type Speech = { samples: Float32Array; words: SpliceWord[] };

/** Replace words `first..last` (inclusive, indexes into the part's word list) with this speech. */
export type LineReplacement = { first: number; last: number; speech: Speech };

/** The old stretch [from, to) became [newFrom, newTo): whole frames from the start of the part. */
export type Region = { from: number; to: number; newFrom: number; newTo: number };

export type SpliceResult = {
  samples: Float32Array;
  /** The whole part's words after the splice. */
  words: SpliceWord[];
  /** A whole number of frames. */
  frames: number;
  regions: Region[];
};

const ms = (n: number) => Math.round(n * 1000) / 1000;
const EDGE_FADE_S = 0.005;

/**
 * A place to cut between two words: a whole-frame boundary inside the longest stretch of real silence between
 * them, as near its middle as the frames allow. The audio is analysed (not the model's word times, which can be
 * off by a few frames), so no speech or breath is clipped.
 */
export function silentCut(
  levels: Float32Array,
  sr: number,
  fps: number,
  gap: { from: number; to: number },
  what: string,
): { cut: number; silenceStart: number; silenceEnd: number } {
  const fs = frameSamples(sr);
  const run = longestSilentRun(levels, Math.max(0, Math.floor((gap.from - 0.05) / FRAME_S)), Math.ceil((gap.to + 0.05) / FRAME_S));
  if (!run) throw new SpliceError(`there is no silence ${what} to cut in`);
  const silenceStart = run.start * fs;
  const silenceEnd = run.end * fs;
  const spf = sr / fps;
  const lowest = Math.ceil(silenceStart / spf);
  const highest = Math.floor(silenceEnd / spf);
  if (lowest > highest) throw new SpliceError(`the pause ${what} is too short to cut on a frame`);
  const k = Math.min(highest, Math.max(lowest, Math.round((silenceStart + silenceEnd) / 2 / spf)));
  return { cut: k * spf, silenceStart, silenceEnd };
}

function fadeEdges(x: Float32Array, sr: number): Float32Array {
  const out = Float32Array.from(x);
  const n = Math.min(Math.round(EDGE_FADE_S * sr), Math.floor(out.length / 2));
  for (let i = 0; i < n; i++) {
    const g = i / n;
    out[i] = out[i]! * g;
    out[out.length - 1 - i] = out[out.length - 1 - i]! * g;
  }
  return out;
}

type Planned = { first: number; last: number; a: number; b: number; pre: Float32Array; speech: Float32Array; postLen: number; speechWords: SpliceWord[] };

/**
 * Puts new speech in place of some lines of a part's audio.
 *
 * - Each line is cut out between its neighbours, at a whole-frame boundary in the middle of the silence there
 *   (the part's first line starts at sample 0, its last line runs to the end).
 * - What goes in is: the silence that was left on the line's side of the cut, the new speech, then the silence
 *   on the other side padded to the next whole frame. So the replaced stretch is a whole number of frames and
 *   everything after it moves by a whole number of frames.
 * - Nothing outside the replaced stretches changes by a single sample.
 * - The last line gets `tailS` of silence after it (the part's own tail), rounded up to a frame.
 */
export function spliceLines(input: {
  samples: Float32Array;
  words: readonly SpliceWord[];
  edits: readonly LineReplacement[];
  sr?: number;
  fps?: number;
  tailS: number;
}): SpliceResult {
  const sr = input.sr ?? SAMPLE_RATE;
  const fps = input.fps ?? FPS;
  const { samples, words } = input;
  const spf = sr / fps;
  if (!Number.isInteger(spf)) throw new SpliceError("the frame rate does not fit the sample rate");
  if (samples.length % spf !== 0) throw new SpliceError("the part's audio is not a whole number of frames");

  const edits = [...input.edits].sort((p, q) => p.first - q.first);
  edits.forEach((e, i) => {
    if (e.first < 0 || e.last < e.first || e.last >= words.length) throw new SpliceError(`line words ${e.first}-${e.last} are outside the part`);
    if (i > 0 && e.first <= edits[i - 1]!.last) throw new SpliceError("two edits cover the same words");
    if (e.speech.samples.length === 0 || e.speech.words.length === 0) throw new SpliceError("the new speech is empty");
  });

  const levels = frameLevels(samples, sr);
  const planned: Planned[] = edits.map((e) => {
    const firstWord = words[e.first]!;
    const lastWord = words[e.last]!;
    const before = words[e.first - 1];
    const after = words[e.last + 1];
    const label = `before "${firstWord.w}"`;
    const labelAfter = `after "${lastWord.w}"`;

    let a = 0;
    let pre = new Float32Array(0);
    if (before) {
      const c = silentCut(levels, sr, fps, { from: before.e, to: firstWord.s }, label);
      a = c.cut;
      pre = samples.slice(c.cut, c.silenceEnd);
    }
    let b = samples.length;
    let postLen = Math.round(input.tailS * sr);
    if (after) {
      const c = silentCut(levels, sr, fps, { from: lastWord.e, to: after.s }, labelAfter);
      b = c.cut;
      postLen = c.cut - c.silenceStart;
    }
    return { first: e.first, last: e.last, a, b, pre, speech: fadeEdges(e.speech.samples, sr), postLen, speechWords: e.speech.words };
  });
  planned.forEach((p, i) => {
    if (i > 0 && p.a < planned[i - 1]!.b) throw new SpliceError("the lines to replace overlap once cut out");
  });

  // Build the new audio and the new word list together.
  const pieces: Float32Array[] = [];
  const outWords: SpliceWord[] = [];
  const regions: Region[] = [];
  let pos = 0; // in the old audio
  let outLen = 0; // in the new audio
  let cursor = 0; // next old word
  const pushOld = (from: number, to: number) => {
    if (to > from) {
      pieces.push(samples.subarray(from, to));
      outLen += to - from;
    }
  };
  const shiftWords = (upTo: number, shift: number) => {
    while (cursor < upTo) {
      const w = words[cursor++]!;
      outWords.push({ w: w.w, s: ms(w.s + shift / sr), e: ms(w.e + shift / sr) });
    }
  };

  let shift = 0; // samples the new audio is longer (+) or shorter (-) than the old
  for (const p of planned) {
    pushOld(pos, p.a);
    shiftWords(p.first, shift);

    const outStart = outLen;
    const content = p.pre.length + p.speech.length;
    const total = Math.ceil((outStart + content + p.postLen) / spf) * spf; // end of the new stretch, on a frame
    const post = new Float32Array(total - outStart - content);
    for (const part of [p.pre, p.speech, post]) pieces.push(part);
    outLen = total;

    for (const w of p.speechWords) {
      outWords.push({ w: w.w, s: ms((outStart + p.pre.length) / sr + w.s), e: ms((outStart + p.pre.length) / sr + w.e) });
    }
    regions.push({ from: p.a / spf, to: p.b / spf, newFrom: outStart / spf, newTo: total / spf });
    shift = total - p.b;
    pos = p.b;
    cursor = p.last + 1;
  }
  pushOld(pos, samples.length);
  shiftWords(words.length, shift);

  const out = new Float32Array(outLen);
  let o = 0;
  for (const piece of pieces) {
    out.set(piece, o);
    o += piece.length;
  }
  return { samples: out, words: outWords, frames: outLen / spf, regions };
}
