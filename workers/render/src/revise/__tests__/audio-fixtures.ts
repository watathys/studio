import { SAMPLE_RATE } from "../../voice/audio/constants";
import type { SpliceWord } from "../splice";

export const SR = SAMPLE_RATE;
export const SPF = SR / 30;

/** A burst of "speech": a sine with a soft attack, so it is clearly louder than silence and has no clicks. */
export function burst(seconds: number, hz = 220, amp = 0.3): Float32Array {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  const ramp = Math.round(0.004 * SR);
  for (let i = 0; i < n; i++) out[i] = Math.sin((2 * Math.PI * hz * i) / SR) * amp * Math.min(1, i / ramp, (n - 1 - i) / ramp);
  return out;
}

/**
 * A part of the voice: lines of words, short gaps inside a line, longer silences between lines. Returns the audio
 * (a whole number of frames, padded with silence) and the words the way the voice step stores them.
 */
export function makePart(lines: number[][], opts: { inWord?: number; between?: number; lead?: number; tail?: number } = {}) {
  const o = { inWord: 0.06, between: 0.32, lead: 0.01, tail: 0.3, ...opts };
  const chunks: Float32Array[] = [];
  const words: SpliceWord[] = [];
  let t = 0;
  const add = (x: Float32Array) => {
    chunks.push(x);
    t += x.length / SR;
  };
  add(new Float32Array(Math.round(o.lead * SR)));
  let n = 0;
  lines.forEach((line, li) => {
    line.forEach((len, wi) => {
      words.push({ w: `w${n++}`, s: Math.round(t * 1000) / 1000, e: Math.round((t + len) * 1000) / 1000 });
      add(burst(len, 200 + 40 * n));
      if (wi < line.length - 1) add(new Float32Array(Math.round(o.inWord * SR)));
    });
    if (li < lines.length - 1) add(new Float32Array(Math.round(o.between * SR)));
  });
  add(new Float32Array(Math.round(o.tail * SR)));
  const total = Math.ceil(chunks.reduce((s, c) => s + c.length, 0) / SPF) * SPF;
  const samples = new Float32Array(total);
  let p = 0;
  for (const c of chunks) {
    samples.set(c, p);
    p += c.length;
  }
  return { samples, words };
}

/** New speech as `spliceLines` wants it: audio plus word times from its first sample. */
export function speechOf(wordLengths: number[], gap = 0.06) {
  const chunks: Float32Array[] = [];
  const words: SpliceWord[] = [];
  let t = 0;
  wordLengths.forEach((len, i) => {
    words.push({ w: `n${i}`, s: Math.round(t * 1000) / 1000, e: Math.round((t + len) * 1000) / 1000 });
    chunks.push(burst(len, 500 + 30 * i, 0.25));
    t += len;
    if (i < wordLengths.length - 1) {
      chunks.push(new Float32Array(Math.round(gap * SR)));
      t += gap;
    }
  });
  const samples = new Float32Array(chunks.reduce((s, c) => s + c.length, 0));
  let p = 0;
  for (const c of chunks) {
    samples.set(c, p);
    p += c.length;
  }
  return { samples, words };
}

export const rms = (x: Float32Array, from: number, to: number) => {
  let s = 0;
  const a = Math.max(0, Math.round(from * SR));
  const b = Math.min(x.length, Math.round(to * SR));
  for (let i = a; i < b; i++) s += x[i]! * x[i]!;
  return Math.sqrt(s / Math.max(1, b - a));
};
