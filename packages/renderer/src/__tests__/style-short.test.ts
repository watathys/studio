import { describe, expect, it } from "vitest";
import { StyleCatalogSchema, StylePackDataSchema, type ShotList } from "@lore/shared";
import { CATALOG, CAMERA_MOVES } from "../style-short/catalog";
import { GUIDE_MD } from "../style-short/guide";
import { buildPlan, viewAt } from "../style-short/plan";
import { SET_DEFS } from "../style-short/sets";
import { ARMS_OF, FACE_OF, PROPS } from "../style-short/vocab";
import { camAt, rigFor } from "../style-short/camera";
import { plannerFor } from "../planners";
import { shopStory } from "../samples";

const shot = (o: Partial<ShotList["shots"][number]> & { set: string }): ShotList["shots"][number] => ({
  id: "s1", part: "hook_A", start: 0, end: 2, light: "night", cast: [], camera: { move: "push", framing: "medium", intensity: 0.5 }, ...o,
});
const listOf = (shots: ShotList["shots"]): ShotList => ({ ...shopStory, shots, style: "style-short" });

describe("style-short catalog", () => {
  it("passes the shared catalog schema and is a valid StylePackData", () => {
    const r = StyleCatalogSchema.safeParse(CATALOG);
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`)).toEqual([]);
    expect(StylePackDataSchema.safeParse({ slug: "style-short", kind: "3d", catalog: CATALOG, guideMd: GUIDE_MD, referenceFrames: [] }).success).toBe(true);
  });

  it("draws every pose and face it advertises", () => {
    for (const p of CATALOG.poses) expect(ARMS_OF[p.id], p.id).toBeTypeOf("string");
    for (const f of CATALOG.faces) expect(FACE_OF[f.id], f.id).toBeTypeOf("string");
  });

  it("gives every held prop a hand drawing and every placed prop a size", () => {
    for (const p of PROPS) {
      if (p.kind === "held") expect(p.hand, p.id).toBeTypeOf("string");
      expect(p.size.every((n) => n > 0), p.id).toBe(true);
    }
  });
});

describe("style-short plan", () => {
  it("plans the sample in Node, one staged shot per timeline shot, and the hit map sees its people", () => {
    const plan = buildPlan(shopStory, "A");
    expect(plan.shots.length).toBeGreaterThan(5);
    const v = viewAt(plan, Math.floor((plan.shots[1]!.placed.a + plan.shots[1]!.placed.b) / 2));
    expect(v.objects.some((o) => o.kind === "character")).toBe(true);
    expect(plannerFor(shopStory).slug).toBe("style-short");
  });

  it("keeps people out of the furniture and inside the stage, in every set", () => {
    for (const set of SET_DEFS) {
      // ask for the middle of the first piece of furniture (or the middle of the room)
      const b0 = set.blocks[0];
      const at: [number, number] = b0 ? [(b0.x[0] + b0.x[1]) / 2, (b0.z[0] + b0.z[1]) / 2] : [0, 0];
      const plan = buildPlan(listOf([shot({ set: set.id, cast: [{ char: "shop_owner", pose: "rest", face: "neutral", at }] })]), "A");
      const [x, , z] = plan.shots[0]!.cast[0]!.at;
      const local = x - Math.round(x / 400) * 400; // places sit at multiples of 400 m on x
      for (const b of set.blocks) expect(local > b.x[0] && local < b.x[1] && z > b.z[0] && z < b.z[1], `${set.id} inside a block`).toBe(false);
      expect(local).toBeGreaterThanOrEqual(set.stage.x[0] - 1e-9);
      expect(local).toBeLessThanOrEqual(set.stage.x[1] + 1e-9);
    }
  });

  it("fits two people in the narrow frame (they stand at most 1.4 m apart)", () => {
    const plan = buildPlan(listOf([shot({ set: "boardroom", cast: [
      { char: "investor", pose: "cross", face: "smug", at: [-2.5, 2] },
      { char: "office_woman", pose: "point", face: "proud", at: [2.5, 2] },
    ] })]), "A");
    const [a, b] = plan.shots[0]!.cast;
    expect(Math.abs(a!.at[0] - b!.at[0])).toBeLessThanOrEqual(1.4 + 1e-9);
  });

  it("can move the camera every way it advertises, inside the set's box", () => {
    const set = SET_DEFS.find((s) => s.id === "attic_office")!;
    const box = { x: [4800 + set.cam.x[0], 4800 + set.cam.x[1]] as [number, number], y: set.cam.y, z: set.cam.z, roof: { x: 4800, ...set.roof! } };
    for (const m of CAMERA_MOVES) {
      const rig = rigFor("wide", { tgt: [4800, 1.2, -1.5], facing: [0, 1], side: 1, move: m.id, k: 1, a: 0, b: 2, box, spread: 0 });
      for (const t of [0, 1, 2]) {
        const c = camAt(rig, t);
        expect(c.pos.every(Number.isFinite), m.id).toBe(true);
        expect(c.pos[1], `${m.id} under the roof`).toBeLessThanOrEqual(set.roof!.ridge - set.roof!.slope * Math.abs(c.pos[0] - 4800));
      }
    }
  });

  it("dissolves only on a change of place or light, and glides on a match cut", () => {
    const plan = buildPlan(listOf([
      shot({ id: "s1", set: "auto_shop", start: 0, end: 2 }),
      shot({ id: "s2", set: "auto_shop", start: 2, end: 4, transition: "match", camera: { move: "orbit", framing: "close", intensity: 0.5 } }),
      shot({ id: "s3", set: "lobby", start: 4, end: 6 }),
    ]), "A");
    expect(plan.shots.map((s) => s.dissolve)).toEqual([false, false, true]);
    const cut = plan.shots[1]!.a;
    const before = plan.shots[0]!.cam(cut);
    const after = plan.shots[1]!.cam(cut);
    expect(after.pos).toEqual(before.pos);
  });
});
