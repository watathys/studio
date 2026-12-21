import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { encodeStereoWav16, type StereoClip } from "../../voice/audio/ffmpeg";
import { dbToGain, gainToDb, measureStereoLufs } from "../loudness";
import { limit, master, masterGainDb, truePeakOf } from "../master";

const SR = 48_000;
const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
const CEILING = dbToGain(-1);

const sine = (hz: number, seconds: number, amp: number, phase = 0) =>
  Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR + phase));
const centred = (mid: Float32Array): StereoClip => ({ mid, side: new Float32Array(mid.length) });

describe("truePeakOf", () => {
  it("finds the peak between two samples", () => {
    // A quarter of the sample rate, 45 degrees off: every sample reads 0.707 of the real peak.
    const x = sine(SR / 4, 0.1, 0.8, Math.PI / 4);
    expect(Math.max(...x.map(Math.abs))).toBeCloseTo(0.8 * Math.SQRT1_2, 2);
    expect(truePeakOf(centred(x))).toBeCloseTo(0.8, 1);
  });
});

describe("master in a looping video", () => {
  /** The gain the limiter left on a steady tone: loud for its last 50 ms, quiet before. */
  const gainAtStart = (loops: boolean) => {
    const x = sine(300, 3, 0.4).map((v, i) => (i > SR * 2.95 ? v * 4 : v));
    const out = master(centred(x), 0, loops);
    expect(out.mid.length).toBe(x.length);
    expect(truePeakOf(out)).toBeLessThanOrEqual(CEILING);
    return out.mid[40]! / x[40]!;
  };
  it("carries the limiter's gain from the last sample into the first", () => {
    expect(gainAtStart(true)).toBeLessThan(0.7);
    expect(gainAtStart(false)).toBeCloseTo(1, 2);
  });
});

describe("limit", () => {
  const loudMoment = () => {
    const x = sine(300, 3, 0.4);
    for (let i = SR; i < SR + 2400; i++) x[i] = x[i]! * 4;
    return x;
  };

  it("returns a quiet clip untouched", () => {
    const clip = centred(sine(300, 1, 0.5));
    expect(limit(clip, CEILING)).toBe(clip);
  });
  it("holds the peak under the ceiling and leaves the rest alone", () => {
    const x = loudMoment();
    const out = limit(centred(x), CEILING);
    expect(truePeakOf(out)).toBeLessThanOrEqual(CEILING + 1e-3);
    expect(out.mid.slice(0, SR / 2)).toEqual(x.slice(0, SR / 2));
    expect(out.mid[2.5 * SR + 40]).toBeCloseTo(x[2.5 * SR + 40]!, 3);
  });
  it("holds a peak on the very first sample", () => {
    const x = sine(300, 0.5, 0.2);
    x[0] = 2;
    expect(Math.abs(limit(centred(x), CEILING).mid[0]!)).toBeLessThanOrEqual(CEILING + 1e-6);
  });
  it("turns both channels down together", () => {
    const mid = loudMoment();
    const out = limit({ mid, side: mid.map((v) => v * 0.25) }, CEILING);
    expect(out.side[SR + 100]! / out.mid[SR + 100]!).toBeCloseTo(0.25, 4);
  });
});

describe("master", () => {
  it("brings a mix to -14 LUFS", () => {
    const clip: StereoClip = { mid: sine(440, 4, 0.05), side: sine(700, 4, 0.02) };
    const out = master(clip, masterGainDb(clip));
    expect(measureStereoLufs(out.mid, out.side)).toBeCloseTo(-14, 1);
  });
  it("leaves silence silent", () => {
    expect(masterGainDb(centred(new Float32Array(SR)))).toBe(0);
  });
  it.skipIf(!hasFfmpeg)("agrees with ffmpeg's loudness meter", () => {
    const clip: StereoClip = { mid: sine(440, 4, 0.1), side: sine(700, 4, 0.04) };
    const dir = mkdtempSync(join(tmpdir(), "master-"));
    try {
      const file = join(dir, "x.wav");
      writeFileSync(file, encodeStereoWav16(clip));
      const log = spawnSync("ffmpeg", ["-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr.toString();
      const summary = log.slice(log.lastIndexOf("Summary"));
      expect(measureStereoLufs(clip.mid, clip.side)).toBeCloseTo(Number(/I:\s+(-[\d.]+)/.exec(summary)![1]), 0);
      expect(gainToDb(truePeakOf(clip))).toBeCloseTo(Number(/Peak:\s+(-[\d.]+)/.exec(summary)![1]), 0);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});
