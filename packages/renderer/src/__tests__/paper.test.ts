import { describe, expect, it } from "vitest";
import { LANTERN_PRO_FACES, LANTERN_PRO_POSES, StylePackDataSchema, type ShotList } from "@lore/shared";
import { clipPlan } from "../clips";
import { hitmapAt, projectView } from "../hitmap";
import { CAST } from "../paper/cast";
import { MOVE_IDS } from "../paper/camera";
import { PLACES } from "../paper/places";
import { buildPaperPlan, paperViewAt, type PaperPlan, TALL, STEP } from "../paper/plan";
import { SEASONS } from "../paper/seasons";
import { flockAt, hasBirds } from "../paper/stage/birds";
import { deerPose } from "../paper/stage/deer";
import { placesLeft } from "../paper/stage/film";
import { BACK, reach } from "../paper/stage/meadow";
import { CATALOG, GUIDE_MD, PEOPLE } from "../paper/style";
import { plannerFor } from "../planners";
import { paperStory, valleyStory } from "../samples";

const HOOKS = ["A", "B", "C", "D", "E"] as const;
const FILMS = HOOKS.flatMap((h) => [["paperStory", paperStory, h], ["valleyStory", valleyStory, h]] as const);
const plan = (list: ShotList, h: (typeof HOOKS)[number]): PaperPlan => buildPaperPlan(PEOPLE, list, h);
const gap = (a: readonly number[], b: readonly number[]): number => Math.hypot(...a.map((v, i) => v - b[i]!));
const change = (list: ShotList, part: string, n: number, to: (s: ShotList["shots"][number]) => ShotList["shots"][number]): ShotList => {
  const id = list.shots.filter((s) => s.part === part)[n]!.id;
  return { ...list, shots: list.shots.map((s) => (s.id === id && s.part === part ? to(s) : s)) };
};

describe("paper pop-up catalog", () => {
  it("offers exactly what can be drawn", () => {
    expect(() => StylePackDataSchema.parse({ slug: "paper-pop-up", kind: "3d", catalog: CATALOG, guideMd: GUIDE_MD, referenceFrames: [] })).not.toThrow();
    expect(CATALOG.sets.map((s) => s.id)).toEqual(PLACES.map((p) => p.id));
    expect(CATALOG.lights.map((l) => l.id).sort()).toEqual(Object.keys(SEASONS).sort());
    expect(CATALOG.cameraMoves.map((m) => m.id).sort()).toEqual([...MOVE_IDS].sort());
    expect(CATALOG.poses).toEqual(LANTERN_PRO_POSES);
    expect(CATALOG.faces).toEqual(LANTERN_PRO_FACES);
    expect(CATALOG.characters).toHaveLength(CAST.length);
  });
});

describe.each(FILMS)("%s", (_name, list, hook) => {
  it(`hook ${hook}: never cuts inside a part`, () => {
    for (const s of plan(list, hook).shots) {
      if (!s.before) continue;
      const [was, is] = [s.before.cam(s.a), s.cam(s.a)];
      expect(gap(was.pos, is.pos), s.placed.shot.id).toBeLessThan(0.001);
      expect(gap(was.look, is.look), s.placed.shot.id).toBeLessThan(0.001);
    }
  });
  it(`hook ${hook}: always looks down on the land, so the sky never shows, and never stands still`, () => {
    const p = plan(list, hook);
    for (const s of p.shots) for (let t = s.a; t < s.b - 0.1; t += 0.1) {
      const c = s.cam(t);
      const down = Math.atan2(c.pos[1] - c.look[1], Math.hypot(c.pos[0] - c.look[0], c.pos[2] - c.look[2]));
      expect(down, s.placed.shot.id).toBeGreaterThan((17 * Math.PI) / 180); // half the lens is 15 degrees
      expect(gap(c.pos, s.cam(t + 0.1).pos), `${s.placed.shot.id} ${t}`).toBeGreaterThan(0.001);
    }
  });
  it(`hook ${hook}: has everybody's face in the picture once it has arrived`, () => {
    const p = plan(list, hook);
    for (const s of p.shots) {
      if (s.placed.shot.camera.framing === "insert") continue;
      for (let f = Math.ceil(s.a * p.fps + (s.b - s.a) * p.fps * 0.66); f < s.placed.b; f += 4) {
        for (const o of projectView(paperViewAt(p, f)).objects.filter((x) => x.kind === "character")) {
          const [x, y] = [o.box.x + o.box.w / 2, o.box.y + o.box.h * 0.16];
          expect(x > 40 && x < 1040 && y > 60 && y < 1920 * 0.76, `${s.placed.shot.id} ${o.id} ${Math.round(x)},${Math.round(y)} @${f}`).toBe(true);
        }
      }
    }
  });
  it(`hook ${hook}: draws the body the same under every hook`, () => {
    const pics = (h: (typeof HOOKS)[number]) => { const p = plan(list, h); return p.shots.filter((s) => s.placed.shot.part === "body").map((s) => [s.station, s.light, s.was, s.cam(s.a + 0.3).pos.map((v) => v.toFixed(6)), s.cast.map((c) => [c.x, c.z, c.part]), s.props.map((q) => [q.id, q.x, q.z])]); };
    expect(JSON.stringify(pics(hook))).toBe(JSON.stringify(pics("A")));
  });
});

describe("what changes between shots", () => {
  it("folds away what the next shot leaves out, and keeps what it keeps", () => {
    const shots = plan(valleyStory, "A").shots.filter((s) => s.placed.shot.part === "body");
    expect(shots[0]!.props.map((p) => [p.id, p.down])).toEqual([["fence", null], ["watchtower", null]]);
    expect(shots[1]!.props.every((p) => p.down !== null && p.down >= shots[1]!.a)).toBe(true);
    const c = plan(valleyStory, "C").shots;
    const [was, is] = [c[0]!, c[1]!].map((s) => s.props.find((p) => p.id === "herd")!);
    expect([is!.x, is!.z, is!.up]).toEqual([was!.x, was!.z, was!.up]);
  });
  it("only tells the hit map about what stands there", () => {
    const p = plan(valleyStory, "A");
    const s = p.shots.find((x) => x.props.some((q) => q.down !== null))!;
    expect(paperViewAt(p, s.placed.a).objects.filter((o) => o.kind === "prop")).toHaveLength(s.placed.shot.props?.length ?? 0);
    expect(hitmapAt(plannerFor(valleyStory), valleyStory, "A", s.placed.a + 40).objects.length).toBeGreaterThan(0);
  });
  it("refuses a place or person it does not have", () => {
    expect(() => plan(change(valleyStory, "hook_A", 0, (s) => ({ ...s, set: "moon_base" })), "A")).toThrow(/moon_base/);
    expect(() => plan(change(paperStory, "hook_A", 0, (s) => ({ ...s, cast: s.cast.map((c) => ({ ...c, char: "nobody" })) })), "A")).toThrow(/nobody/);
  });
});

describe("deer", () => {
  it("keep their feet planted and only move their heads, slowly", () => {
    const step = 1 / 30;
    const nods: number[] = [];
    for (let seed = 1; seed < 40; seed++) for (let t = 0; t < 30; t += step) {
      const [was, is] = [deerPose(t, seed), deerPose(t + step, seed)];
      expect(is.legs).toEqual(was.legs);
      expect(Math.abs(is.nod - was.nod), `seed ${seed} at ${t}`).toBeLessThan(1.6 * step); // radians a second
      nods.push(is.nod);
    }
    expect(Math.min(...nods)).toBeLessThan(-1.6); // and they do graze
  });
});

describe("birds", () => {
  const shots = FILMS.flatMap(([, list, h]) => plan(list, h).shots);
  it("come when the snow goes, and never in autumn or winter", () => {
    const wide = shots.filter((s) => ["wide", "medium"].includes(s.placed.shot.camera.framing));
    const thaw = wide.filter((s) => SEASONS[s.was].snow > 0.5 && SEASONS[s.light].flowers > 0);
    expect(thaw.length).toBeGreaterThan(0);
    expect(thaw.every(hasBirds)).toBe(true);
    expect(shots.filter((s) => SEASONS[s.light].flowers === 0).some(hasBirds)).toBe(false);
  });
  it("stay out of rooms", () => {
    expect(shots.some((s) => s.station.place.floor && SEASONS[s.light].flowers > 0)).toBe(true);
    expect(shots.filter((s) => s.station.place.floor).some(hasBirds)).toBe(false);
  });
  it("fly smoothly, high above everybody", () => {
    const step = 1 / 30;
    for (const s of shots.filter(hasBirds)) for (let t = s.a; t < s.b + 2; t += step) {
      const [was, is] = [flockAt(s, t), flockAt(s, t + step)];
      for (const b of is) expect(b.y, s.placed.shot.id).toBeGreaterThan(TALL * 1.1); // clear of every head
      if (was.length && is.length) is.forEach((b, i) => expect(gap([b.x, b.y, b.z], [was[i]!.x, was[i]!.y, was[i]!.z])).toBeLessThan(0.5));
    }
  });
});

describe("the land", () => {
  it("goes on past both sides of every picture", () => {
    for (const s of FILMS.flatMap(([, list, h]) => plan(list, h).shots).filter((x) => x.arrives && x.station.index === 0)) for (let t = s.a; t < s.b; t += 0.2) {
      const { pos, look } = s.cam(t);
      const [dx, dy, dz] = [0, 1, 2].map((i) => look[i]! - pos[i]!) as [number, number, number];
      const flat = Math.hypot(dx, dz);
      const down = Math.atan2(-dy, flat);
      for (const side of [-1, 1]) for (const v of [-1, -0.5, 0, 0.5, 0.9]) { // from the bottom of the picture to near its top
        const tan = Math.tan(Math.PI / 12);
        const ray = [flat / Math.hypot(flat, dy) * 1 + Math.sin(down) * tan * v, -Math.sin(down) + Math.cos(down) * tan * v] as const;
        const far = -pos[1]! / ray[1];
        const [fx, fz] = [dx / flat, dz / flat];
        const x = pos[0]! + far * (fx * ray[0] - fz * side * tan * (9 / 16)) - s.station.x;
        const z = pos[2]! + far * (fz * ray[0] + fx * side * tan * (9 / 16)) - s.station.z;
        expect(Math.abs(x), `${s.placed.shot.id} at depth ${z.toFixed(1)}`).toBeLessThan(reach(z));
      }
    }
  });
  it("goes on to the left when the next place comes up", () => {
    for (const s of FILMS.flatMap(([, list, h]) => plan(list, h).shots)) for (let t = s.a; t < s.b; t += 0.2) {
      const x = s.cam(t).look[0]!;
      const last = placesLeft(s, x).at(-1)?.shot.station ?? s.station;
      // the first place has open land of its own there
      if (last.index > 0) expect(last.x - STEP / 2, s.placed.shot.id).toBeLessThan(x - reach(BACK) + 0.5);
    }
  });
});

describe("cached clips", () => {
  const keys = (list: ShotList, h: (typeof HOOKS)[number] = "A") => clipPlan(list, h, { packVersion: "1", resolution: "1080x1920" });
  const body = (list: ShotList, h?: (typeof HOOKS)[number]) => keys(list, h).filter((c) => c.part === "body").map((c) => c.key);
  it("draws later shots again when an earlier one of the take changes, and earlier ones not", () => {
    const [was, is] = [body(valleyStory), body(change(valleyStory, "body", 2, (s) => ({ ...s, light: "spring" })))];
    expect(is.slice(0, 2)).toEqual(was.slice(0, 2));
    for (let i = 2; i < was.length; i++) expect(is[i]).not.toBe(was[i]);
  });
  it("shares the body between the hooks", () => {
    for (const h of HOOKS) expect(body(valleyStory, h)).toEqual(body(valleyStory));
  });
});
