import { describe, expect, it } from "vitest";
import { checkAudio as checkClip, findSilences } from "../audio";

/** The same sound on both speakers. */
const checkAudio = (mid: Float32Array, ...rest: [number, { silentOk?: boolean }?]) => checkClip({ mid, side: new Float32Array(mid.length) }, ...rest);

const sine = (seconds: number, amp: number, lead = 0) => {
  const x = new Float32Array(Math.round(seconds * 48_000));
  for (let i = Math.round(lead * 48_000); i < x.length; i++) x[i] = amp * Math.sin((2 * Math.PI * 440 * i) / 48_000);
  return x;
};

describe("checkAudio", () => {
  it("passes a mix at the right level, starting on frame 0, as long as the picture", () => {
    expect(checkAudio(sine(5, 0.2), 5)).toEqual([]);
  });

  it("flags audio that is too quiet or too loud", () => {
    expect(checkAudio(sine(5, 0.02), 5).map((f) => f.check)).toEqual(["loudness"]);
    expect(checkAudio(sine(5, 0.9), 5).some((f) => f.check === "loudness")).toBe(true);
  });

  it("flags clipping", () => {
    const x = sine(5, 0.2);
    x[1000] = 1;
    expect(checkAudio(x, 5).map((f) => f.message).join()).toContain("clips");
  });

  it("hears a peak on one side only, and allows a video with no audio stream to be silent", () => {
    const mid = sine(5, 0.2);
    const side = new Float32Array(mid.length);
    side[1000] = 1;
    expect(checkClip({ mid, side }, 5).map((f) => f.message).join()).toContain("clips");
    expect(checkClip(null, 5, { silentOk: true })).toEqual([]);
  });

  it("flags silence at the start (the first word must start on frame 0)", () => {
    const flags = checkAudio(sine(5, 0.25, 0.4), 5);
    expect(flags.map((f) => f.message).join()).toContain("first 150 ms");
  });

  it("flags audio that is not as long as the picture", () => {
    expect(checkAudio(sine(4.5, 0.25), 5).map((f) => f.message).join()).toContain("4.50 s but the picture is 5.00 s");
    expect(checkAudio(sine(5.05, 0.25), 5)).toEqual([]);
  });

  it("flags a missing or silent track", () => {
    expect(checkAudio(new Float32Array(0), 5).map((f) => f.message)).toEqual(["the video has no audio"]);
    expect(checkAudio(new Float32Array(0), 5, { silentOk: true })).toEqual([]);
    expect(checkAudio(new Float32Array(48_000 * 5), 5).some((f) => f.message.includes("silent"))).toBe(true);
  });
});

describe("findSilences (short_qa.py silencedetect)", () => {
  it("finds dropouts of 0.3 s or more below -45 dB", () => {
    const x = sine(5, 0.2);
    x.fill(0, 48_000 * 2, 48_000 * 2.5);
    x.fill(0, 48_000 * 4, 48_000 * 4.1); // too short to count
    const found = findSilences(x);
    expect(found).toHaveLength(1);
    expect(found[0]![0]).toBeCloseTo(2, 2);
    expect(found[0]![1]).toBeCloseTo(2.5, 2);
    expect(checkAudio(x, 5).map((f) => f.message).join()).toContain("1 silent gap");
  });
});
