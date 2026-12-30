import type { Shot, ShotList } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { actAt, gestureOf } from "../flat/act";
import { FRAME, toScreen } from "../flat/camera";
import { buildFlatPlan, castBox, LIGHTS } from "../flat/plan";
import { PROP_BY_ID, PROPS, STUDY_PROPS } from "../flat/props";
import { tallyOf } from "../existential/Mind";
import { asleep, seated, sleeps } from "../flat/posture";
import { SCENES } from "../existential/scenes";
import { CATALOG, GUIDE_MD, STYLE } from "../existential/style";
import { CATALOG as MID_CENTURY } from "../midcentury/style";
import { existentialStory } from "../samples";

const only = (change: Partial<Shot>): ShotList => {
  const first = existentialStory.shots.find((s) => s.part === "hook_A")!;
  return { ...existentialStory, shots: existentialStory.shots.map((s) => (s.id === first.id ? { ...s, props: [], text: [], ...change } : s)) };
};
const shotOf = (change: Partial<Shot>) => buildFlatPlan(STYLE, only(change), "A").shots[0]!;
const one = (pose = "rest", holds?: string) => [{ char: "the_one", at: [0, 0] as [number, number], pose, face: "neutral", ...(holds ? { holds } : {}) }];
const camera = (framing: Shot["camera"]["framing"]) => ({ move: "push", framing, intensity: 0.3 });

describe("existential's furnished places", () => {
  it("are drawable, with something in front of the people in each", () => {
    for (const s of SCENES) {
      expect(s.front?.length, s.id).toBeGreaterThan(3);
      for (const q of [...s.bg, ...s.back, ...s.mid, ...s.front!]) expect(q.p.length > 2 && q.p.flat().every(Number.isFinite), `${s.id} ${q.c}`).toBe(true);
    }
  });

  it.each([...SCENES.map((s) => s.id), "mind"])("%s: the face is in the picture and above the captions at every size", (set) => {
    for (const framing of ["wide", "medium", "close"] as const) for (const light of LIGHTS) {
      const s = shotOf({ set, light, cast: one(), camera: camera(framing) });
      const c = s.cast[0]!;
      const head = STYLE.sets[set]!.head;
      const b = castBox(c, 0.5);
      const [x, y] = toScreen(s.cam(s.a + 0.5), head?.x ?? b.x + b.w / 2, head?.y ?? b.y + b.h * 0.12);
      expect(x > 60 && x < FRAME.w - 60 && y > 100 && y < FRAME.h * 0.74, `${framing} ${light} ${x} ${y}`).toBe(true);
    }
  });

  it("lays the first person in the bed and stands the second one behind it", () => {
    const s = shotOf({ set: "bedroom", light: "night", camera: camera("wide"), cast: [...one("raise"), { char: "lab_woman", at: [1, 0], pose: "chest", face: "neutral", holds: "clipboard" }] });
    expect(s.cast[0]).toMatchObject({ lies: true, pose: "rest" });
    expect(s.cast[0]!.holds).toBeUndefined();
    expect(s.cast[1]!.lies).toBeUndefined();
    expect(s.cast[1]!.x).toBeGreaterThan(s.cast[0]!.x + 250);
    expect(castBox(s.cast[0]!, 0).w).toBeGreaterThan(castBox(s.cast[0]!, 0).h);
  });

  it("never walks anybody in at a desk", () => {
    for (const set of ["study_desk", "library", "memory_test"]) {
      const { part } = shotOf({ set, light: "night", cast: one("open"), camera: { ...camera("wide"), move: "track" } }).cast[0]!;
      expect(part.entrance).toBe("there");
      expect(part.beats.some((b) => b.do === "step" || b.do === "hop")).toBe(false);
    }
  });

  it("puts props on the desk, not on the floor behind it", () => {
    const s = shotOf({ set: "study_desk", light: "night", cast: one(), camera: camera("wide"), props: [{ id: "book_stack", at: [1.4, 0] }] });
    expect(s.props[0]!.y).toBe(STYLE.sets.study_desk!.surface);
  });
});

describe("posture", () => {
  const actor = (pose: string, holds = false) => ({ dx: 0, dy: 0, sx: 1, sy: 1, turn: 0, facing: 0 as const, look: 0 as const, g: gestureOf(pose, "neutral", holds) });
  it("rests idle hands on the desk and leaves busy ones alone", () => {
    expect(seated(actor("rest")).g.main.over).toBe(true);
    expect(seated(actor("rest")).g.main.hand[1]).toBeLessThan(actor("rest").g.main.hand[1]);
    expect(seated(actor("chest", true)).g.main).toEqual(actor("chest", true).g.main);
  });
  it("shuts the eyes of a sleeper, not of somebody who worries", () => {
    expect(sleeps("neutral")).toBe(true);
    expect(sleeps("worried")).toBe(false);
    expect(asleep(actor("rest"), "neutral").g.face.eyes).toBe("squint");
    expect(asleep(actor("rest"), "worried").g.face.eyes).toBe("dot");
  });
  it("still acts while seated", () => {
    const { part } = shotOf({ set: "study_desk", light: "night", cast: one(), camera: camera("wide") }).cast[0]!;
    expect(JSON.stringify(seated(actAt(part, 0.3)))).not.toBe(JSON.stringify(seated(actAt(part, 0.9))));
  });
});

describe("the counting wall", () => {
  it.each([
    ["6 OUT OF 10", 6, 6, 10], ["2 OR 3 OUT OF 10", 2, 3, 10], ["1 IN 4", 1, 1, 4], ["60 OUT OF 100", 6, 6, 10], ["3/5", 3, 3, 5], ["12 OUT OF 10", 10, 10, 10], ["NO NUMBERS", 0, 0, 10],
  ])("%s", (words, sure, most, of) => expect(tallyOf(words)).toEqual({ sure, most, of }));
  it("lights nothing without a sign", () => expect(tallyOf(null).sure).toBe(0));
});

describe("what the planner is told", () => {
  it("offers the study things here and leaves the other flat styles' lists alone", () => {
    const ids = CATALOG.props.map((p) => p.id);
    for (const p of STUDY_PROPS) expect(ids).toContain(p.id);
    expect(MID_CENTURY.props.map((p) => p.id)).toEqual(PROPS.map((p) => p.id));
  });
  it("names only places, people and things that exist", () => {
    const known = new Set([...Object.values(CATALOG).flat().map((e) => e.id), "holds", "props", "crowd", "match", "whip", "sign", "title", "label", "pose", "framing", "wide", "insert"]);
    const named = [...GUIDE_MD.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]!);
    expect(named.filter((n) => !known.has(n))).toEqual([]);
  });
  it("has no held thing that cannot be drawn", () => {
    for (const p of CATALOG.props) expect(PROP_BY_ID[p.id]?.draw().every((s) => s.p.flat().every(Number.isFinite)), p.id).toBe(true);
  });
});
