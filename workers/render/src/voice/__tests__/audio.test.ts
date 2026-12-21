import { spawnSync } from "node:child_process";
import type { AlignedWord } from "@lore/ai";
import { describe, expect, it } from "vitest";
import { firstVoicedFrame, frameLevels } from "../audio/analyze";
import { SAMPLE_RATE as SR } from "../audio/constants";
import { applyCuts, remapTime } from "../audio/cuts";
import { decodeToMono48k, decodeToStereo48k, encodeStereoWav16, encodeWav16 } from "../audio/ffmpeg";
import { clampGainDb, levelSentences, median } from "../audio/level";
import { processPart } from "../audio/process-part";

type Seg = { dur: number; amp?: number };

/** Builds a signal from segments: amp > 0 is a 220 Hz tone, no amp is silence. Returns the start of each segment. */
function build(segs: Seg[]) {
  const starts: number[] = [];
  const total = segs.reduce((n, s) => n + Math.round(s.dur * SR), 0);
  const x = new Float32Array(total);
  let pos = 0;
  for (const s of segs) {
    starts.push(pos / SR);
    const n = Math.round(s.dur * SR);
    if (s.amp) for (let i = 0; i < n; i++) x[pos + i] = s.amp * Math.sin((2 * Math.PI * 220 * i) / SR);
    pos += n;
  }
  return { x, starts };
}

const word = (w: string, s: number, e: number, sentence = 0): AlignedWord => ({ w, s, e, sentence });
const rmsDb = (x: Float32Array, from: number, to: number) => {
  const part = x.subarray(Math.round(from * SR), Math.round(to * SR));
  return 20 * Math.log10(Math.sqrt(part.reduce((n, v) => n + v * v, 0) / part.length) || 1e-9);
};

describe("lead-in trim", () => {
  it("starts the first word on frame 0", () => {
    const { x } = build([{ dur: 0.5 }, { dur: 0.4, amp: 0.3 }, { dur: 0.3 }]);
    const out = processPart({ samples: x, sr: SR, kind: "body", words: [word("Hi", 0.45, 0.9)] });
    expect(firstVoicedFrame(frameLevels(out.samples, SR))).toBeLessThanOrEqual(2);
    expect(out.words[0]!.s).toBe(0);
    expect(out.words[0]!.e).toBeCloseTo(0.41, 1);
  });
});

describe("pause capping", () => {
  const words = (beat?: string) => [word(beat ?? "chicken", 0.1, 0.5), word("sold", 1.5, 2.0)];
  const sig = () => build([{ dur: 0.1 }, { dur: 0.4, amp: 0.3 }, { dur: 1.0 }, { dur: 0.5, amp: 0.3 }, { dur: 0.2 }]);

  it("cuts a long pause down to 0.22 s", () => {
    const out = processPart({ samples: sig().x, sr: SR, kind: "body", words: words() });
    const gap = out.words[1]!.s - out.words[0]!.e;
    expect(gap).toBeGreaterThan(0.2);
    expect(gap).toBeLessThan(0.26);
    // The words still land on speech and the gap is silent.
    expect(rmsDb(out.samples, out.words[1]!.s + 0.05, out.words[1]!.e - 0.05)).toBeGreaterThan(-25);
    expect(rmsDb(out.samples, out.words[0]!.e + 0.05, out.words[1]!.s - 0.05)).toBeLessThan(-60);
  });

  it("keeps a longer beat after an ellipsis", () => {
    const out = processPart({ samples: sig().x, sr: SR, kind: "body", words: words("chicken...") });
    const gap = out.words[1]!.s - out.words[0]!.e;
    expect(gap).toBeGreaterThan(0.42);
    expect(gap).toBeLessThan(0.49);
  });

  it("keeps a longer beat before a punch line", () => {
    const w = [
      word("Konbini", 0.1, 0.2, 0), word("sold", 0.2, 0.3, 0), word("half", 0.3, 0.4, 0),
      word("the", 0.4, 0.45, 0), word("chicken.", 0.45, 0.5, 0),
      word("One", 1.5, 1.7, 1), word("star.", 1.7, 2.0, 1),
    ];
    const out = processPart({ samples: sig().x, sr: SR, kind: "body", words: w });
    const gap = out.words[5]!.s - out.words[4]!.e;
    expect(gap).toBeGreaterThan(0.37);
    expect(gap).toBeLessThan(0.44);
  });

  it("leaves short natural pauses alone", () => {
    const { x } = build([{ dur: 0.1 }, { dur: 0.4, amp: 0.3 }, { dur: 0.15 }, { dur: 0.5, amp: 0.3 }, { dur: 0.2 }]);
    const out = processPart({ samples: x, sr: SR, kind: "body", words: [word("a", 0.1, 0.5), word("b", 0.65, 1.15)] });
    expect(out.words[1]!.s - out.words[0]!.e).toBeCloseTo(0.15, 1);
  });

  it("does not cut where the gap is not really silent", () => {
    const { x } = build([{ dur: 0.1 }, { dur: 0.4, amp: 0.3 }, { dur: 1.0, amp: 0.02 }, { dur: 0.5, amp: 0.3 }, { dur: 0.2 }]);
    const out = processPart({ samples: x, sr: SR, kind: "body", words: words() });
    expect(out.words[1]!.s - out.words[0]!.e).toBeGreaterThan(0.9);
  });
});

describe("leveling", () => {
  const twoSentences = (a: number, b: number) => ({
    ...build([{ dur: 0.5, amp: a }, { dur: 0.3 }, { dur: 0.5, amp: b }]),
    words: [word("a", 0, 0.5, 0), word("b", 0.8, 1.3, 1)],
  });

  it("brings close sentences to the same loudness", () => {
    const { x, words } = twoSentences(0.2, 0.28);
    const res = levelSentences(x, SR, words);
    expect(Math.abs(rmsDb(res.samples, 0.05, 0.45) - rmsDb(res.samples, 0.85, 1.25))).toBeLessThan(0.2);
  });

  it("clamps the gain to -4..+6 dB", () => {
    const { x, words } = twoSentences(0.03, 0.5);
    const res = levelSentences(x, SR, words);
    expect(res.gainsDb[0]).toBeCloseTo(6, 5);
    expect(res.gainsDb[1]).toBeCloseTo(-4, 5);
    expect(clampGainDb(20)).toBe(6);
    expect(clampGainDb(-20)).toBe(-4);
  });

  it("levels a hook to the body's median", () => {
    const { x, words } = twoSentences(0.2, 0.2);
    const res = levelSentences(x, SR, [words[0]!], -20);
    expect(Math.abs(rmsDb(res.samples, 0.05, 0.45) - -20)).toBeLessThan(0.3);
    expect(res.gainsDb).toHaveLength(1);
  });

  it("never clips", () => {
    const { x, words } = twoSentences(0.3, 0.9);
    const res = levelSentences(x, SR, words);
    expect(Math.max(...res.samples.map(Math.abs))).toBeLessThanOrEqual(0.98 + 1e-6);
  });

  it("median", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });
});

describe("real end and hookLength", () => {
  it("hook ends at the real end + 0.4 s, in whole frames", () => {
    const { x } = build([{ dur: 0.1 }, { dur: 1.0, amp: 0.3 }, { dur: 2.0 }]);
    // The model says the last word ended early (rising question): the audio decides.
    const out = processPart({ samples: x, sr: SR, kind: "hook", words: [word("Why", 0.1, 0.9)] });
    expect(out.realEndS).toBeGreaterThan(1.0);
    expect(out.frames).toBe(Math.ceil((out.realEndS + 0.4) * 30));
    expect(out.samples.length).toBe(out.frames * 1600);
    expect(out.durationS).toBeCloseTo(out.frames / 30, 6);
  });

  it("pads a hook whose audio ends too early and ends the body 0.3 s after the voice", () => {
    const { x } = build([{ dur: 0.1 }, { dur: 0.5, amp: 0.3 }, { dur: 0.05 }]);
    const hook = processPart({ samples: x, sr: SR, kind: "hook", words: [word("Hi", 0.1, 0.6)] });
    expect(hook.durationS).toBeGreaterThanOrEqual(0.5 + 0.4 - 0.05);
    const body = processPart({ samples: x, sr: SR, kind: "body", words: [word("Hi", 0.1, 0.6)] });
    expect(body.frames).toBeLessThan(hook.frames);
  });
});

describe("cuts", () => {
  it("removes samples and remaps times", () => {
    const x = new Float32Array(SR * 2);
    const cuts = [{ start: SR * 0.5, end: SR * 1.0 }];
    expect(applyCuts(x, cuts, SR).length).toBe(SR * 1.5);
    expect(remapTime(1.5, SR, cuts)).toBeCloseTo(1.0, 6);
    expect(remapTime(0.25, SR, cuts)).toBeCloseTo(0.25, 6);
    expect(remapTime(0.75, SR, cuts)).toBeCloseTo(0.5, 6);
  });
});

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

describe.skipIf(!hasFfmpeg)("ffmpeg decode", () => {
  it("decodes an mp3 to mono 48 kHz samples", async () => {
    const mp3 = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "sine=frequency=330:duration=1", "-ar", "44100", "-f", "mp3", "pipe:1"]);
    expect(mp3.status).toBe(0);
    const samples = await decodeToMono48k(new Uint8Array(mp3.stdout));
    expect(Math.abs(samples.length - SR)).toBeLessThan(3000);
    expect(rmsDb(samples, 0.2, 0.8)).toBeGreaterThan(-30);
  });

  it("reports bad input", async () => {
    await expect(decodeToMono48k(new Uint8Array([1, 2, 3]))).rejects.toThrow(/ffmpeg/);
  });
});

describe("encodeWav16", () => {
  it("writes a valid 48 kHz mono header", () => {
    const wav = encodeWav16(new Float32Array(480));
    expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
    expect(wav.readUInt32LE(24)).toBe(48000);
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.readUInt32LE(40)).toBe(960);
    expect(wav.length).toBe(44 + 960);
  });
});

describe.skipIf(!hasFfmpeg)("stereo", () => {
  const tone = (hz: number) => Float32Array.from({ length: 4800 }, (_, i) => 0.3 * Math.sin((2 * Math.PI * hz * i) / 48_000));

  it("keeps mid and side through a WAV, and the mono version is the mid", async () => {
    const clip = { mid: tone(400), side: tone(900) };
    const wav = new Uint8Array(encodeStereoWav16(clip));
    const back = await decodeToStereo48k(wav);
    const mono = await decodeToMono48k(wav);
    for (const i of [100, 2000, 4700]) {
      expect(back.mid[i]!).toBeCloseTo(clip.mid[i]!, 3);
      expect(back.side[i]!).toBeCloseTo(clip.side[i]!, 3);
      expect(mono[i]!).toBeCloseTo(clip.mid[i]!, 3);
    }
  });
  it("is not misled by a title with the word data in it", async () => {
    const titled = spawnSync("ffmpeg", ["-v", "error", "-i", "pipe:0", "-metadata", "title=big data rain", "-c:a", "flac", "-f", "flac", "pipe:1"], { input: encodeWav16(tone(400)) }).stdout;
    const back = await decodeToStereo48k(new Uint8Array(titled));
    expect(back.mid.length).toBe(tone(400).length);
    expect(back.mid[2000]!).toBeCloseTo(tone(400)[2000]!, 3);
  });
  it("reads a mono file at the same level, with a silent side", async () => {
    const back = await decodeToStereo48k(new Uint8Array(encodeWav16(tone(400))));
    expect(back.mid[2000]!).toBeCloseTo(tone(400)[2000]!, 3);
    expect(back.side.every((v) => v === 0)).toBe(true);
  });
});
