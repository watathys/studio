import { describe, expect, it } from "vitest";
import { SoundKitSchema } from "@lore/shared";
import { readKit, cleanLoop, oneChannel, shorten, wholeBars } from "../build";
import { earshotArgs, synthArgs } from "../tools";

const SR = 48_000;

describe("kit.json", () => {
  it("is valid, and every id is used once", async () => {
    const kit = await readKit();
    const ids = [...kit.sfx, ...kit.music].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("has music, a soft chord for punch lines, and no comedy stings", async () => {
    const kit = await readKit();
    expect(kit.music.length).toBeGreaterThan(0);
    expect(kit.sfx.some((e) => e.tags.includes("chord"))).toBe(true);
    expect(kit.sfx.filter((e) => /\bsting|rimshot|boing|trombone/.test(`${e.from} ${e.name}`))).toEqual([]);
  });
  it("only takes sounds from the three tools", () => {
    const entry = { id: "x", name: "x", tags: [], from: "https://example.com/x.wav" };
    expect(SoundKitSchema.safeParse({ sfx: [entry], music: [] }).success).toBe(false);
  });
});

describe("wholeBars", () => {
  it("cuts the padding an MP3 adds after the last bar", () => {
    expect(wholeBars(8 * 2 * SR + 2000, 120)).toBe(8 * 2 * SR);
  });
  it("refuses a file that stops mid-bar or falls short", () => {
    expect(wholeBars(7.5 * 2 * SR, 120)).toBeNull();
    expect(wholeBars(8 * 2 * SR - 2000, 120)).toBeNull();
  });
});

describe("command lines", () => {
  const entry = { id: "x", name: "x", tags: [] };
  it("passes the kit's options to earshot", () => {
    expect(earshotArgs({ ...entry, from: "earshot:step/heels", events: 4, seed: 0, energy: -0.5 }, "step/heels", "x.wav")).toEqual([
      "make", "--sound", "step/heels", "-o", "x.wav", "--seed=0", "--events=4", "--energy=-0.5",
    ]);
  });
  it("passes recipe parameters to sfxwright", () => {
    expect(synthArgs({ ...entry, from: "sfxwright:swing", params: { thickness: 0.006 } }, "swing", "x.wav")).toEqual([
      "synth", "swing", "--out", "x.wav", "--sr", "48000", "--seed", "0", "--param", "thickness=0.006",
    ]);
  });
});

describe("cleanLoop", () => {
  // 1 s of a 100.25 Hz tone on a DC offset: a quarter wave short of closing, so a hard cut would click.
  const tone = Float32Array.from({ length: 48_960 }, (_, i) => 0.05 + 0.4 * Math.sin((2 * Math.PI * 100.25 * i) / 48_000));
  const loop = cleanLoop({ mid: tone, side: tone.map((v) => v / 2) }, 48_000);
  const normalStep = (2 * Math.PI * 100.25 * 0.4) / 48_000;

  it("joins its end to its start without a click, at the exact length", () => {
    expect(Math.abs(tone[0]! - tone[47_999]!)).toBeGreaterThan(normalStep * 10);
    expect(loop.mid).toHaveLength(48_000);
    expect(Math.abs(loop.mid[0]! - loop.mid[47_999]!)).toBeLessThan(normalStep * 2);
    expect(Math.abs(loop.side[0]! - loop.side[47_999]!)).toBeLessThan(normalStep * 2);
  });
  it("takes out the DC offset", () => {
    expect(Math.abs(loop.mid.reduce((a, b) => a + b, 0) / 48_000)).toBeLessThan(1e-4);
  });
});

describe("shorten", () => {
  const ones = { mid: new Float32Array(SR * 4).fill(0.5), side: new Float32Array(SR * 4).fill(0.1) };
  it("cuts a long recording and fades it out", () => {
    const { mid, side } = shorten(ones, 2);
    expect(mid).toHaveLength(2 * SR);
    expect(side).toHaveLength(2 * SR);
    expect(mid[SR]).toBe(0.5);
    expect(mid[2 * SR - 1]).toBe(0);
  });
  it("leaves a short one alone", () => expect(shorten(ones, 5)).toBe(ones));
});

describe("oneChannel", () => {
  it("keeps a sound that cancels out in mono", () => {
    const out = oneChannel({ mid: new Float32Array([0, 0]), side: new Float32Array([0.5, -0.25]) });
    expect([...out.mid]).toEqual([0.5, -0.25]);
    expect([...out.side]).toEqual([0, 0]);
  });
});
