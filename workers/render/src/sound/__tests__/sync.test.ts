import { describe, expect, it } from "vitest";
import { MAX_LEAD_S, syncOffset } from "../sync";

const SR = 48_000;
const shaped = (seconds: number, level: (t: number) => number) =>
  Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => level(i / SR) * Math.sin((2 * Math.PI * 500 * i) / SR));
const at = (x: Float32Array) => syncOffset(x) / SR;

describe("syncOffset", () => {
  it("is at the start of a hit", () => expect(at(shaped(1, (t) => Math.exp(-8 * t)))).toBeLessThan(0.02));
  it("skips silence before a hit", () => expect(at(shaped(1, (t) => (t < 0.3 ? 0 : Math.exp(-8 * (t - 0.3)))))).toBeCloseTo(0.3, 1));
  it("is in the middle of a whoosh", () => {
    const whoosh = at(shaped(1, (t) => Math.sin(Math.PI * t) ** 2));
    expect(whoosh).toBeGreaterThan(0.35);
    expect(whoosh).toBeLessThan(0.65);
  });
  it("is at the end of a swell", () => expect(at(shaped(1.5, (t) => (t / 1.5) ** 3))).toBeGreaterThan(1.3));
  it("is the first of several knocks, even when a later one is louder", () => {
    const knocks = shaped(1.2, (t) => [0.6, 0.8, 1].reduce((s, a, k) => s + (t >= k * 0.4 ? a * Math.exp(-30 * (t - k * 0.4)) : 0), 0));
    expect(at(knocks)).toBeLessThan(0.02);
  });
  it("is at the start of a steady sound", () => expect(at(shaped(4, () => 0.5))).toBeLessThan(0.02));
  it("never leads by more than the limit", () => expect(at(shaped(8, (t) => t / 8))).toBeLessThanOrEqual(MAX_LEAD_S));
  it("is 0 for silence", () => expect(syncOffset(new Float32Array(SR))).toBe(0));
});
