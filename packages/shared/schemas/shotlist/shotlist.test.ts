import { describe, expect, it } from "vitest";
import { validShotList } from "../../validate-shotlist/fixtures";
import { StyleCatalogSchema } from "../stylepack";
import { ShotListSchema } from "./shotlist";

describe("ShotListSchema", () => {
  it("accepts a valid list with optional fields", () => {
    const list = validShotList();
    list.shots[0] = {
      ...list.shots[0]!,
      crowd: "commuters",
      props: [{ id: "mug", at: [1, 2] }],
      text: [{ kind: "sign", words: "OPEN" }],
      transition: "whip",
      cast: [{ char: "ada", pose: "present", face: "happy", holds: "mug", at: [0, 1], action: "hands over the mug" }],
    };
    expect(ShotListSchema.safeParse(list).success).toBe(true);
  });

  it("keeps the style slug the list was planned in, and leaves it out of old lists", () => {
    const list = validShotList();
    expect(ShotListSchema.parse({ ...list, style: "ink-mill" }).style).toBe("ink-mill");
    expect(ShotListSchema.parse(list).style).toBeUndefined();
    expect(ShotListSchema.safeParse({ ...list, style: "Ink Mill!" }).success).toBe(false);
  });

  it.each([
    ["fps other than 30", (l: ReturnType<typeof validShotList>) => ({ ...l, fps: 24 })],
    ["a landscape frame", (l: ReturnType<typeof validShotList>) => ({ ...l, width: 1920, height: 1080 })],
    ["a hook length with a gap", (l: ReturnType<typeof validShotList>) => ({ ...l, hookLength: { A: 90, B: 90, D: 90 } })],
    ["a fractional hook length", (l: ReturnType<typeof validShotList>) => ({ ...l, hookLength: { ...l.hookLength, A: 90.5 } })],
    ["no shots", (l: ReturnType<typeof validShotList>) => ({ ...l, shots: [] })],
  ])("rejects %s", (_name, mutate) => {
    expect(ShotListSchema.safeParse(mutate(validShotList())).success).toBe(false);
  });

  it("rejects bad shots", () => {
    const base = validShotList();
    const bad = (patch: object) => ShotListSchema.safeParse({ ...base, shots: [{ ...base.shots[0], ...patch }] }).success;
    expect(bad({})).toBe(true);
    expect(bad({ end: 0 })).toBe(false); // end must be after start
    expect(bad({ part: "hook_F" })).toBe(false);
    expect(bad({ camera: { move: "push", framing: "extreme", intensity: 0.3 } })).toBe(false);
    expect(bad({ camera: { move: "push", framing: "wide", intensity: 1.5 } })).toBe(false);
    expect(bad({ set: "Not A Slug" })).toBe(false);
    expect(bad({ transition: "dissolve" })).toBe(false);
    expect(bad({ text: [{ kind: "poster", words: "x" }] })).toBe(false);
    expect(bad({ cast: [{ char: "ada", pose: "rest", face: "neutral", at: [1] }] })).toBe(false);
  });

  it("rejects a caption that ends before it starts", () => {
    const base = validShotList();
    expect(ShotListSchema.safeParse({ ...base, captions: [{ w: "hi", s: 1, e: 0.5 }] }).success).toBe(false);
    expect(ShotListSchema.safeParse({ ...base, captions: [{ w: "hi", s: 1, e: 1 }] }).success).toBe(true);
  });
});

describe("StyleCatalogSchema", () => {
  const entry = (id: string, description = "A thing.") => ({ id, description });
  const catalog = {
    sets: [entry("street")], lights: [entry("day")], characters: [entry("ada")], poses: [entry("rest")],
    faces: [entry("neutral")], props: [], crowds: [], cameraMoves: [entry("push")],
  };

  it("accepts a catalog", () => {
    expect(StyleCatalogSchema.safeParse(catalog).success).toBe(true);
  });
  it("rejects duplicate ids within a category", () => {
    expect(StyleCatalogSchema.safeParse({ ...catalog, sets: [entry("street"), entry("street")] }).success).toBe(false);
  });
  it("rejects multi-line or empty descriptions and bad ids", () => {
    expect(StyleCatalogSchema.safeParse({ ...catalog, sets: [entry("street", "line one\nline two")] }).success).toBe(false);
    expect(StyleCatalogSchema.safeParse({ ...catalog, sets: [entry("street", " ")] }).success).toBe(false);
    expect(StyleCatalogSchema.safeParse({ ...catalog, sets: [entry("Main Street")] }).success).toBe(false);
  });
  it("requires every category", () => {
    const { crowds: _crowds, ...rest } = catalog;
    expect(StyleCatalogSchema.safeParse(rest).success).toBe(false);
  });
});
