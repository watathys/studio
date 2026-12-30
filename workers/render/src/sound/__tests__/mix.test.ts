import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { HOOK_LETTERS, hookPart, type CaptionWord, type HookLetter, type MusicTrack, type ShotList } from "@lore/shared";
import { validShotList, withHookCount } from "@lore/shared/fixtures";
import { timeStretch } from "../../voice/audio/ffmpeg";
import { duckEnvelope, speechSpans } from "../duck";
import { dbToGain, gainToDb, loudestLufs, measureLufs } from "../loudness";
import { buildMusicBed } from "../music-bed";
import { SAMPLES_PER_FRAME, mixAll, mixVariant, silentVoice, voiceGainDb, variantFrames, type MixInput, type VoiceParts } from "../mix";

const SR = 48_000;
const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

const sine = (hz: number, seconds: number, amp: number) =>
  Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR));

const rms = (x: Float32Array, fromS: number, toS: number) => {
  let s = 0;
  const a = Math.round(fromS * SR), b = Math.round(toS * SR);
  for (let i = a; i < b; i++) s += x[i]! * x[i]!;
  return Math.sqrt(s / (b - a));
};
const db = (x: number) => 20 * Math.log10(x);

/** "Speech": a few harmonics, switched on for each word. */
function speech(words: { s: number; e: number }[], seconds: number): Float32Array {
  const x = new Float32Array(Math.round(seconds * SR));
  for (const w of words) {
    for (let i = Math.round(w.s * SR); i < Math.min(x.length, Math.round(w.e * SR)); i++) {
      const t = i / SR;
      x[i] = 0.12 * Math.sin(2 * Math.PI * 180 * t) + 0.07 * Math.sin(2 * Math.PI * 360 * t) + 0.04 * Math.sin(2 * Math.PI * 900 * t);
    }
  }
  return x;
}

/** A 4-bar bed at 100 bpm (9.6 s) with a beat pulse, so a seam or a restart would be audible in the numbers. */
function bed(): Float32Array {
  const P = Math.round(9.6 * SR);
  return Float32Array.from({ length: P }, (_, i) => {
    const t = i / SR;
    const beat = 0.5 + 0.5 * Math.cos(2 * Math.PI * (t / 0.6));
    return 0.2 * beat * Math.sin(2 * Math.PI * 440 * t) + 0.1 * Math.sin(2 * Math.PI * 220 * t);
  });
}

const burst = (seconds = 0.4) => Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 600 * i) / SR) * Math.exp(-6 * (i / SR / seconds)));

const track: MusicTrack = { id: "warm-loop", mood: "warm", bpm: 100, loopable: true, path: "music/warm-loop.wav" };

function setup(over: Partial<ShotList> = {}, voiceOn = true) {
  const list: ShotList = { ...validShotList(), ...over };
  const hookWords = (l: (typeof HOOK_LETTERS)[number]) => list.captions.filter((c) => c.part === hookPart(l));
  const bodyWords = list.captions.filter((c) => !c.part);
  const voice: VoiceParts = {
    hook: Object.fromEntries(
      HOOK_LETTERS.map((l) => [l, voiceOn ? speech(hookWords(l), list.hookLength[l]! / 30) : new Float32Array(list.hookLength[l]! * SAMPLES_PER_FRAME)]),
    ) as VoiceParts["hook"],
    body: voiceOn ? speech(bodyWords, 12) : new Float32Array(12 * SR),
  };
  const input = (letter: (typeof HOOK_LETTERS)[number], extra: Partial<MixInput> = {}): MixInput => ({
    letter,
    list,
    voice,
    sfx: new Map([["whoosh", burst()], ["stamp-thud", burst(0.3)]]),
    music: { track, samples: bed() },
    loopFormat: true,
    voiceGainDb: voiceOn ? voiceGainDb(voice.body) : 0,
    ...extra,
  });
  return { list, voice, input };
}

describe("loudness", () => {
  it("reads a 1 kHz sine at -23 dBFS RMS as about -23 LUFS, and moves 6 dB for a doubling", () => {
    const x = sine(1000, 3, 0.1);
    expect(measureLufs(x)).toBeCloseTo(-23, 0);
    expect(measureLufs(x.map((v) => v * 2)) - measureLufs(x)).toBeCloseTo(6.02, 1);
  });
  it("ignores silence around the sound (gating) and calls silence silent", () => {
    const x = new Float32Array(SR * 6);
    x.set(sine(1000, 2, 0.1), SR * 2);
    expect(measureLufs(x)).toBeCloseTo(measureLufs(sine(1000, 2, 0.1)), 0);
    expect(measureLufs(new Float32Array(SR))).toBe(-120);
  });
  it("measures a very short sound", () => {
    expect(measureLufs(sine(1000, 0.05, 0.1))).toBeGreaterThan(-40);
  });
});

describe("loudestLufs", () => {
  it("hears a sharp click in a quiet recording as loud as the click alone", () => {
    const click = burst(0.1);
    const quiet = sine(300, 3, 0.02);
    quiet.set(click, SR);
    expect(loudestLufs(quiet)).toBeCloseTo(loudestLufs(click), 0);
    expect(measureLufs(quiet)).toBeLessThan(loudestLufs(quiet) - 5);
  });
  it("calls silence silent", () => expect(loudestLufs(new Float32Array(SR))).toBe(-120));
});

describe("duckEnvelope", () => {
  const words = [{ s: 1, e: 1.5 }, { s: 1.6, e: 2.4 }, { s: 5, e: 5.4 }];
  const env = duckEnvelope(words, 8 * SR, SR, { circular: false });
  const at = (s: number) => gainToDb(env[Math.round(s * SR)]!);

  it("merges words with short gaps into one stretch of speech", () => {
    expect(speechSpans(words)).toEqual([{ s: 1, e: 2.4 }, { s: 5, e: 5.4 }]);
  });
  it("sits at -5 dB under words (including the short gap between them) and 0 dB in the open", () => {
    expect(at(1.2)).toBeCloseTo(-5, 1);
    expect(at(1.55)).toBeCloseTo(-5, 1);
    expect(at(2.0)).toBeCloseTo(-5, 1);
    expect(at(0.5)).toBeCloseTo(0, 1);
    expect(at(3.9)).toBeCloseTo(0, 1);
    expect(at(7.5)).toBeCloseTo(0, 1);
  });
  it("is already down when a word starts", () => {
    expect(at(1.0)).toBeLessThan(-4.8);
    expect(at(5.0)).toBeLessThan(-4.8);
  });
  it("in a loop, the last sample is at the same level as frame 0 when a word starts at frame 0", () => {
    const loop = duckEnvelope([{ s: 0, e: 0.5 }, { s: 3, e: 4 }], 6 * SR, SR, { circular: true });
    expect(gainToDb(loop[0]!)).toBeCloseTo(-5, 0);
    expect(Math.abs(gainToDb(loop[loop.length - 1]!) - gainToDb(loop[0]!))).toBeLessThan(0.15);
    // Not in a loop it would start ducked and end open.
    const open = duckEnvelope([{ s: 0, e: 0.5 }], 6 * SR, SR, { circular: false });
    expect(gainToDb(open[open.length - 1]!)).toBeCloseTo(0, 1);
  });
});

describe("buildMusicBed", () => {
  const stepOf = (x: Float32Array, i: number) => Math.abs(x[(i + 1) % x.length]! - x[i]!);
  const maxStep = (x: Float32Array) => {
    let m = 0;
    for (let i = 0; i < x.length - 1; i++) m = Math.max(m, stepOf(x, i));
    return m;
  };

  it("returns exactly the length asked for, whatever the track length", async () => {
    for (const length of [SR * 3, SR * 9.6, SR * 25 + 17]) {
      const out = await buildMusicBed({ samples: bed(), loopable: true, length: Math.round(length), sr: SR, loopFormat: true });
      expect(out.samples.length).toBe(Math.round(length));
    }
  });
  it("a loop format has no fade and no jump from the last sample to the first", async () => {
    const out = await buildMusicBed({ samples: bed(), loopable: true, length: SR * 20, sr: SR, loopFormat: true });
    const jump = Math.abs(out.samples[out.samples.length - 1]! - out.samples[0]!);
    expect(jump).toBeLessThanOrEqual(maxStep(bed()) * 2);
    // Same level at the end as at the start (it is mid-phrase, not fading).
    expect(Math.abs(db(rms(out.samples, 19.9, 20)) - db(rms(out.samples, 0, 0.1)))).toBeLessThan(3);
    expect(db(rms(out.samples, 19.5, 20))).toBeGreaterThan(db(rms(out.samples, 9, 10)) - 3);
  });
  it.skipIf(!hasFfmpeg)("stretches so whole loops fit the video, and the seam stays clean", async () => {
    const out = await buildMusicBed({ samples: bed(), loopable: true, length: SR * 20, sr: SR, loopFormat: true, stretch: timeStretch });
    expect(out.tempo).toBeCloseTo((9.6 * 2) / 20, 3);
    expect(out.samples.length).toBe(SR * 20);
    expect(Math.abs(out.samples[out.samples.length - 1]! - out.samples[0]!)).toBeLessThanOrEqual(maxStep(bed()) * 2);
  });
  describe("when the video loops", () => {
    const BPM = 120; // a bar is 2 s
    /** A click on every beat over a soft tone, 8 bars (16 s). */
    const beats = () => {
      const x = sine(200, 16, 0.02);
      for (let b = 0; b < 32; b++) for (let i = 0; i < 480; i++) x[b * SR * 0.5 + i]! += 0.5 * Math.sin((2 * Math.PI * 1000 * i) / SR) * (1 - i / 480);
      return x;
    };
    const clicksOf = (x: Float32Array) => {
      const at: number[] = [];
      for (let i = 0; i < x.length; i++) if (Math.abs(x[i]!) > 0.25 && (at.length === 0 || i - at[at.length - 1]! > SR * 0.1)) at.push(i);
      return at;
    };

    it.skipIf(!hasFfmpeg)("fits whole bars when whole passes do not fit, so the beat carries on across the loop point", async () => {
      const length = Math.round(SR * 23.4); // 1.46 passes, 11.7 bars
      const out = await buildMusicBed({ samples: beats(), loopable: true, bpm: BPM, length, sr: SR, loopFormat: true, stretch: timeStretch });
      expect(out.samples.length).toBe(length);
      expect(out.tempo).toBeCloseTo(24 / 23.4, 3);
      const clicks = clicksOf(out.samples);
      const beat = length / 48;
      const acrossTheLoop = clicks[0]! + length - clicks[clicks.length - 1]!;
      expect(Math.abs(acrossTheLoop - beat)).toBeLessThan(SR * 0.02);
      expect(clicks).toHaveLength(48);
    });
    it.skipIf(!hasFfmpeg)("does not swell at the loop point", async () => {
      for (const seconds of [16, 24, 32]) { // 1 pass, 12 bars, 2 passes
        const tone = sine(200, 16, 0.3);
        const { samples: x } = await buildMusicBed({ samples: tone, loopable: true, bpm: BPM, length: SR * seconds, sr: SR, loopFormat: true, stretch: timeStretch });
        const middle = db(rms(x, 5, 6));
        expect(Math.abs(db(rms(x, seconds - 0.15, seconds - 0.1)) - middle)).toBeLessThan(0.7);
        expect(Math.abs(db(rms(x, 0.01, 0.04)) - middle)).toBeLessThan(0.7);
      }
    });
    it("leaves a file alone that is not whole bars at its bpm", async () => {
      const out = await buildMusicBed({ samples: beats(), loopable: true, bpm: 97, length: Math.round(SR * 23.4), sr: SR, loopFormat: true, stretch: async (c) => [...c] });
      expect(out.tempo).toBe(1);
    });
  });
  it("a non-looping format plays from the start and fades out at the end", async () => {
    const out = await buildMusicBed({ samples: bed(), loopable: true, length: SR * 20, sr: SR, loopFormat: false });
    expect(out.samples[0]).toBe(bed()[0]);
    expect(db(rms(out.samples, 19.95, 20))).toBeLessThan(db(rms(out.samples, 9, 10)) - 20);
  });
  it("repeats a seamless loop exactly on time, without eating into each pass", async () => {
    const out = await buildMusicBed({ samples: bed(), loopable: true, length: SR * 40, sr: SR, loopFormat: false });
    const P = bed().length;
    expect(out.samples[3 * P + 1234]).toBe(bed()[1234]);
  });
  it.skipIf(!hasFfmpeg)("stretches both channels together, so they stay in step", async () => {
    const samples = bed();
    const out = await buildMusicBed({ samples, side: samples.map((v) => v / 2), loopable: true, length: SR * 20, sr: SR, loopFormat: true, stretch: timeStretch });
    for (const i of [SR, 7 * SR, 19 * SR]) expect(out.side![i]!).toBeCloseTo(out.samples[i]! / 2, 2);
  });
  it("joins copies of a bed that does not loop with a crossfade, and still ends exactly on length", async () => {
    const short = sine(300, 4, 0.3);
    const out = await buildMusicBed({ samples: short, loopable: false, length: SR * 11, sr: SR, loopFormat: false });
    expect(out.samples.length).toBe(SR * 11);
    // A crossfade of equal tones keeps the level (no hole at the seam).
    expect(db(rms(out.samples, 3.4, 3.6))).toBeGreaterThan(db(rms(out.samples, 1, 2)) - 4);
  });
});

describe("mixVariant", () => {
  it("is exactly hookLength + body frames long, for every hook, at 48 kHz", async () => {
    const { list, voice, input } = setup();
    for (const l of HOOK_LETTERS) {
      const { samples, stats } = await mixVariant(input(l));
      expect(stats.frames).toBe(variantFrames(list, l, voice.body));
      expect(samples.length).toBe(stats.frames * SAMPLES_PER_FRAME);
      expect(samples.length).toBe((90 + 360) * 1600);
    }
  });

  it("sets the voice to -16 LUFS", async () => {
    const { input } = setup({ sfx: [] });
    const { stats } = await mixVariant(input("A"));
    expect(stats.voiceLufs).toBeCloseTo(-16, 0);
  });

  it("puts the music 14 LU under the voice (the list's gain), and holds it inside the outer limits (a note may go past 13-15)", async () => {
    // Music only: silent voice, no words, so nothing ducks.
    const lufsOf = async (gainDb: number) => {
      const { input } = setup({ sfx: [], captions: [], music: { trackId: "warm-loop", gainDb } }, false);
      return measureLufs((await mixVariant(input("B"))).samples);
    };
    expect(await lufsOf(-14)).toBeCloseTo(-16 - 14, 0);
    expect(await lufsOf(-13)).toBeCloseTo(-16 - 13, 0);
    expect(await lufsOf(-18)).toBeCloseTo(-16 - 18, 0); // a note ("too loud") took it past the planner's 15
    expect(await lufsOf(-45)).toBeCloseTo(-16 - 30, 0); // never quieter than the floor
    expect(await lufsOf(-3)).toBeCloseTo(-16 - 8, 0); // never louder than the ceiling
  });

  it("ducks the music 5 dB under a word", async () => {
    const musicOnly = (captions: CaptionWord[]) => setup({ sfx: [], captions }, false).input("C");
    const free = (await mixVariant(musicOnly([]))).samples;
    const ducked = (await mixVariant(musicOnly([{ w: "real", s: 2.05, e: 2.9, part: "hook_C" }]))).samples;
    expect(db(rms(ducked, 2.3, 2.7)) - db(rms(free, 2.3, 2.7))).toBeCloseTo(-5, 0);
    expect(db(rms(ducked, 0.2, 0.8)) - db(rms(free, 0.2, 0.8))).toBeCloseTo(0, 0);
  });

  it("in a loop format the music is at frame 0's level at the loop point; otherwise it fades out", async () => {
    const { input } = setup({ sfx: [] }, false);
    const looped = (await mixVariant(input("A"))).samples;
    const end = db(rms(looped, 14.99, 15));
    const start = db(rms(looped, 0, 0.01));
    expect(Math.abs(end - start)).toBeLessThan(1);
    const faded = (await mixVariant(input("A", { loopFormat: false }))).samples;
    expect(db(rms(faded, 14.95, 15))).toBeLessThan(db(rms(faded, 9, 10)) - 20);
  });

  it("places effects to the sample, the body's after the hook, a hook's only in its own variant", async () => {
    const sfx = [
      { id: "stamp-thud", at: 2.5, gainDb: -6, part: "body" as const },
      { id: "whoosh", at: 0.5, gainDb: -6, part: "hook_B" as const },
    ];
    const { input } = setup({ sfx }, false);
    const none = setup({ sfx: [], captions: [] }, false).input("B");
    const base = (await mixVariant({ ...none, music: { track, samples: new Float32Array(SR).fill(0) } })).samples;
    const withSfx = (await mixVariant({ ...input("B"), list: { ...input("B").list, captions: [] }, music: { track, samples: new Float32Array(SR).fill(0) } })).samples;
    const firstDiff = (a: Float32Array, b: Float32Array, from = 0) => {
      for (let i = from; i < a.length; i++) if (a[i] !== b[i]) return i;
      return -1;
    };
    // Hook B's whoosh at 0.5 s; the body's stamp at hook (90 frames = 3 s) + 2.5 s.
    expect(firstDiff(withSfx, base)).toBe(Math.round(0.5 * SR) + 1);
    expect(firstDiff(withSfx, base, 2 * SR)).toBe(Math.round((3 + 2.5) * SR) + 1);
    // Variant A has the body's stamp but not B's whoosh.
    const a = (await mixVariant({ ...input("A"), list: { ...input("A").list, captions: [] }, music: { track, samples: new Float32Array(SR).fill(0) } })).samples;
    const baseA = (await mixVariant({ ...setup({ sfx: [], captions: [] }, false).input("A"), music: { track, samples: new Float32Array(SR).fill(0) } })).samples;
    expect(firstDiff(a, baseA)).toBe(Math.round((3 + 2.5) * SR) + 1);
  });

  it("sets each effect 6 dB under the voice", async () => {
    const sfx = [{ id: "stamp-thud", at: 5, gainDb: -6, part: "body" as const }];
    const silent = { track, samples: new Float32Array(SR) };
    const onlySfx = (await mixVariant({ ...setup({ sfx, captions: [] }, false).input("A"), music: silent })).samples;
    // Its loudest 100 ms is as far above -22 (-16 - 6) as a typical effect's loudest is above its average.
    expect(Math.abs(loudestLufs(onlySfx) - (-16 - 6 + 3.5))).toBeLessThan(1);
  });

  it("never clips: a spiky effect cannot push the mix over the ceiling", async () => {
    const spike = new Float32Array(SR / 10);
    spike[100] = 1;
    for (let i = 1000; i < spike.length; i++) spike[i] = 0.001 * Math.sin(i);
    const sfx = [{ id: "stamp-thud", at: 4, gainDb: -6, part: "body" as const }];
    const { input } = setup({ sfx });
    const { letter: _l, voiceGainDb: _g, ...base } = input("A");
    const all = await mixAll({ ...base, sfx: new Map([["stamp-thud", spike]]) });
    expect(all.A!.stats.peak).toBeLessThanOrEqual(dbToGain(-1) + 1e-3);
    // Only that moment is turned down: the voice two seconds away is as loud as without the spike.
    const { letter: _l2, voiceGainDb: _g2, ...calm } = setup({ sfx: [] }).input("A");
    const without = await mixAll(calm);
    expect(db(rms(all.A!.samples, 9, 10)) - db(rms(without.A!.samples, 9, 10))).toBeCloseTo(0, 0);
  });

  it("lands the loudest moment of a swell on the beat it was placed at, not its first sample", async () => {
    const swell = Float32Array.from({ length: SR }, (_, i) => 0.5 * (i / SR) ** 2 * Math.sin((2 * Math.PI * 600 * i) / SR));
    const sfx = [{ id: "whoosh", at: 4, gainDb: -6, part: "body" as const }];
    const { input } = setup({ sfx, captions: [] }, false);
    const { samples } = await mixVariant({ ...input("A"), sfx: new Map([["whoosh", swell]]), music: { track, samples: new Float32Array(SR) } });
    const last = samples.reduce((end, v, i) => (Math.abs(v) > 1e-4 ? i : end), 0) / SR;
    expect(last).toBeGreaterThan(3 + 4);
    expect(last).toBeLessThan(3 + 4 + 0.12); // hook (3 s) + 4 s: it ends there instead of starting there
  });

  it("keeps the width of stereo music, and its mono version is the mono mix", async () => {
    const { input } = setup({ sfx: [] });
    const wide = { track, samples: bed(), side: bed().map((v) => v * 0.5) };
    const mono = await mixVariant(input("A"));
    const stereo = await mixVariant(input("A", { music: wide }));
    expect(rms(mono.side, 0, 15)).toBe(0);
    expect(rms(stereo.side, 5, 10)).toBeGreaterThan(0);
    expect(stereo.samples).toEqual(mono.samples);
  });

  it("mixAll masters every variant to -14 LUFS", async () => {
    const { input } = setup();
    const { letter: _l, voiceGainDb: _g, ...base } = input("A");
    for (const mix of Object.values(await mixAll(base))) {
      expect(mix.stats.lufs).toBeGreaterThan(-15);
      expect(mix.stats.lufs).toBeLessThan(-13);
    }
  });

  it("fails clearly when an effect was not loaded", async () => {
    const { input } = setup();
    await expect(mixVariant({ ...input("A"), sfx: new Map() })).rejects.toThrow(/was not loaded/);
  });

  it("mixAll gives one body to all five variants", async () => {
    const { input } = setup({ sfx: [] });
    const { letter: _l, voiceGainDb: _g, ...base } = input("A");
    const all = await mixAll(base);
    expect(Object.keys(all)).toEqual(["A", "B", "C", "D", "E"]);
    const bodyOf = (l: "A" | "E") => all[l]!.stats.voiceLufs;
    expect(Math.abs(bodyOf("A") - bodyOf("E"))).toBeLessThan(0.5);
  });
});

describe("a video with three hooks", () => {
  it("mixAll makes one mix per hook it has, and no others", async () => {
    const list = { ...withHookCount(validShotList(), 3), sfx: [] };
    const hookWords = (l: HookLetter) => list.captions.filter((c) => c.part === hookPart(l));
    const voice: VoiceParts = {
      hook: Object.fromEntries((["A", "B", "C"] as const).map((l) => [l, speech(hookWords(l), 3)])),
      body: speech(list.captions.filter((c) => !c.part), 12),
    };
    const all = await mixAll({ list, voice, sfx: new Map(), music: { track, samples: bed() }, loopFormat: true });
    expect(Object.keys(all)).toEqual(["A", "B", "C"]);
  });

  it("refuses a hook the video does not have", async () => {
    const list = withHookCount(validShotList(), 3);
    const voice: VoiceParts = { hook: { A: speech([], 3) }, body: speech([], 12) };
    await expect(mixVariant({ letter: "D", list, voice, sfx: new Map(), music: { track, samples: bed() }, loopFormat: true, voiceGainDb: 0 })).rejects.toThrow(/no voice for hook D/);
  });
});

describe("gain helpers", () => {
  it("round trip", () => expect(gainToDb(dbToGain(-7.5))).toBeCloseTo(-7.5, 6));
});

describe("a video in which nobody speaks", () => {
  it("has a silent part for its opening and its body, as long as its picture", () => {
    const list = withHookCount(validShotList(), 1);
    const quiet = silentVoice(list);
    expect(quiet.body.every((x) => x === 0)).toBe(true);
    expect(variantFrames(list, "A", quiet.body)).toBeGreaterThan(list.bodyStart);
  });
});
