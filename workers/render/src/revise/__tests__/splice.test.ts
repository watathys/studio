import { describe, expect, it } from "vitest";
import { SpliceError, spliceLines } from "../splice";
import { makePart, rms, speechOf, SPF, SR } from "./audio-fixtures";

// Three lines of three words. Lines are 0.32 s apart, words inside a line 0.06 s apart.
const part = () => makePart([[0.3, 0.3, 0.3], [0.3, 0.3, 0.3], [0.3, 0.3, 0.3]]);
const sec = (frames: number) => frames / 30;
const equalRange = (a: Float32Array, from: number, b: Float32Array, to: number, n: number) => {
  for (let i = 0; i < n; i++) if (a[from + i] !== b[to + i]) return false;
  return true;
};

describe("spliceLines", () => {
  it("replaces a middle line: whole frames, cuts in silence, nothing else touched, later words shift by whole frames", () => {
    const { samples, words } = part();
    const speech = speechOf([0.5, 0.45]);
    const out = spliceLines({ samples, words, tailS: 0.3, edits: [{ first: 3, last: 5, speech }] });

    expect(out.samples.length % SPF).toBe(0);
    expect(out.frames * SPF).toBe(out.samples.length);
    const [r] = out.regions;
    expect(r).toBeDefined();
    for (const t of [r!.from, r!.to, r!.newFrom, r!.newTo]) expect(Number.isInteger(t), `${t} is a whole frame`).toBe(true);

    // The cuts sit in real silence in the original audio (a few ms either side of them are exactly zero).
    for (const cut of [r!.from, r!.to]) expect(rms(samples, sec(cut) - 0.004, sec(cut) + 0.004)).toBe(0);
    // Before the region and after it, not one sample differs.
    expect(equalRange(out.samples, 0, samples, 0, r!.from * SPF)).toBe(true);
    expect(equalRange(out.samples, r!.newTo * SPF, samples, r!.to * SPF, samples.length - r!.to * SPF)).toBe(true);

    // Words: the first line stays, the new words sit where the new speech is, the last line moved by whole frames.
    expect(out.words.slice(0, 3)).toEqual(words.slice(0, 3));
    expect(out.words.length).toBe(3 + 2 + 3);
    const shift = sec(r!.newTo - r!.to);
    out.words.slice(5).forEach((w, i) => {
      expect(w.s).toBeCloseTo(words[6 + i]!.s + shift, 3);
      expect(w.e).toBeCloseTo(words[6 + i]!.e + shift, 3);
    });
    // The new speech is really there, and loud, from its first word to its last.
    expect(rms(out.samples, out.words[3]!.s + 0.05, out.words[3]!.e - 0.05)).toBeGreaterThan(0.1);
    expect(rms(out.samples, out.words[4]!.s + 0.05, out.words[4]!.e - 0.05)).toBeGreaterThan(0.1);
    // ...and the audio ends on the last line's own tail: the old tail, moved.
    expect(out.samples.length - samples.length).toBe((r!.newTo - r!.to) * SPF);
  });

  it("the first line starts at sample 0 with its first word on frame 0", () => {
    const { samples, words } = part();
    const out = spliceLines({ samples, words, tailS: 0.3, edits: [{ first: 0, last: 2, speech: speechOf([0.4, 0.4, 0.4, 0.4]) }] });
    expect(out.regions[0]!.from).toBe(0);
    expect(out.regions[0]!.newFrom).toBe(0);
    expect(out.words[0]!.s).toBe(0);
    expect(out.words.length).toBe(4 + 6);
    expect(rms(out.samples, 0.02, 0.35)).toBeGreaterThan(0.1);
  });

  it("the last line keeps the part's tail, rounded up to a frame", () => {
    const { samples, words } = part();
    const out = spliceLines({ samples, words, tailS: 0.3, edits: [{ first: 6, last: 8, speech: speechOf([0.6, 0.6]) }] });
    const last = out.words.at(-1)!;
    const tail = out.samples.length / SR - last.e;
    expect(tail).toBeGreaterThanOrEqual(0.3 - 1e-6);
    expect(tail).toBeLessThan(0.3 + 1 / 30 + 0.02);
    expect(out.samples.length % SPF).toBe(0);
    expect(out.regions[0]!.to).toBe(samples.length / SPF);
  });

  it("two lines in a row share one cut, and the pause between them is the old pause", () => {
    const { samples, words } = part();
    const out = spliceLines({
      samples,
      words,
      tailS: 0.3,
      edits: [
        { first: 3, last: 5, speech: speechOf([0.5, 0.5]) },
        { first: 6, last: 8, speech: speechOf([0.35, 0.35, 0.35]) },
      ],
    });
    const [a, b] = out.regions;
    expect(a!.to).toBe(b!.from);
    expect(a!.newTo).toBe(b!.newFrom);
    expect(out.words.length).toBe(3 + 2 + 3);
    const gap = out.words[5]!.s - out.words[4]!.e;
    expect(gap).toBeGreaterThan(0.3);
    expect(gap).toBeLessThan(0.45);
  });

  it("speech that is longer or shorter moves everything after it by exactly the difference", () => {
    const { samples, words } = part();
    for (const lengths of [[0.2], [0.8, 0.8, 0.8, 0.8]]) {
      const out = spliceLines({ samples, words, tailS: 0.3, edits: [{ first: 3, last: 5, speech: speechOf(lengths) }] });
      const r = out.regions[0]!;
      expect(out.samples.length - samples.length).toBe(((r.newTo - r.newFrom) - (r.to - r.from)) * SPF);
      expect(out.samples.length % SPF).toBe(0);
    }
  });

  it("refuses a cut where there is no pause to cut in", () => {
    const { samples, words } = makePart([[0.3, 0.3], [0.3, 0.3]], { between: 0.01 });
    expect(() => spliceLines({ samples, words, tailS: 0.3, edits: [{ first: 2, last: 3, speech: speechOf([0.4]) }] })).toThrow(SpliceError);
  });

  it("refuses overlapping edits and audio that is not whole frames", () => {
    const { samples, words } = part();
    const s = speechOf([0.3]);
    expect(() => spliceLines({ samples, words, tailS: 0.3, edits: [{ first: 3, last: 5, speech: s }, { first: 5, last: 6, speech: s }] })).toThrow(/same words/);
    expect(() => spliceLines({ samples: samples.subarray(0, samples.length - 7), words, tailS: 0.3, edits: [{ first: 3, last: 5, speech: s }] })).toThrow(/whole number of frames/);
  });
});
