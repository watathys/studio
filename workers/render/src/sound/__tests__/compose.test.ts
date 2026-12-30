import { AD_MOODS, type AdLook, type ShotList } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { compose, shapeOf, songOf } from "../compose";
import { SR } from "../compose/synth";

const BEATS = [4, 4, 4, 6, 4, 4, 6].map((beats, i) => ({ beats, press: i === 3 }));
const look = (mood: AdLook["music"]["mood"], name = "Junbi"): Pick<AdLook, "name" | "music"> => ({ name, music: { mood, bpm: 120, key: 5 } });
const length = 16 * SR;
const song = (l: ReturnType<typeof look>) => compose({ look: l, moments: BEATS, length });
const loudness = (samples: Float32Array | readonly number[], from: number, to: number) => {
  const part = Array.from(samples.slice(Math.round(from * SR), Math.round(to * SR)));
  return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length);
};

describe("the song of an ad", () => {
  it("changes only where a moment does", () => {
    const { edges, drop, lift, end, total } = shapeOf(BEATS);
    expect([drop, lift, end].every((b) => edges.includes(b))).toBe(true);
    expect([drop < lift, lift < end, end < total]).toEqual([true, true, true]);
  });
  it.each(AD_MOODS)("is as long as the ad, never too loud, and louder once the product is there: %s", (mood) => {
    const { left, right } = song(look(mood));
    expect([left.length, right.length]).toEqual([length, length]);
    expect(Array.from(left).every(Number.isFinite)).toBe(true);
    expect(Math.max(...Array.from({ length: 160 }, (_, i) => loudness(left, i / 10, (i + 1) / 10)))).toBeLessThan(1);
    const drop = shapeOf(BEATS).drop / 2;
    expect(loudness(left, drop, drop + 1.5)).toBeGreaterThan(loudness(left, 0, 1.5));
  });
  it("is the same every time, and another one for another company or mood", () => {
    const head = (l: ReturnType<typeof look>) => Array.from(song(l).left.slice(0, SR));
    const junbi = head(look("bounce"));
    expect(head(look("bounce"))).toEqual(junbi);
    expect(head(look("bounce", "Ringo"))).not.toEqual(junbi);
    expect(head(look("chill"))).not.toEqual(junbi);
  });
  it("is only made for an ad", () => expect(() => songOf({ shots: [] } as unknown as ShotList)).toThrow(/only a spec ad/));
});
