import { checkWorld, drawsWorlds, WorldSchema, type ShotList, type WorldPerson } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { clipPlan } from "../clips";
import { gestureOf } from "../flat/act";
import { dressFigure } from "../flat/dress";
import { figureParts } from "../flat/figure";
import { drawWorld, placesOf } from "../flat/world";
import { bounds } from "../flat/geom";
import { hitmapAt } from "../hitmap";
import { CAST } from "../midcentury/cast";
import { LOOK } from "../midcentury/palette";
import { plannerFor } from "../planners";
import { midCenturyStory } from "../samples";
import { FIRST_PARTY_STYLE_DATA, offeredStyles } from "../style-data";
import { madeOf, ROOM } from "../made/stage";
import { CAVE } from "./fixtures/cave";
import { PIZZERIA } from "./fixtures/pizzeria";
import { DENTIST, WAREHOUSE } from "./fixtures/worlds";

const styles = FIRST_PARTY_STYLE_DATA.filter((s) => drawsWorlds(s.slug));
const inDentist = (style: string, char: string): ShotList => ({ ...midCenturyStory, style, world: DENTIST, shots: midCenturyStory.shots.map((s) => ({ ...s, set: "dental_room", props: [], crowd: undefined, cast: [{ char, at: [0, 0], pose: "chest", face: "happy", holds: "tooth_model" }] })) as ShotList["shots"] });

describe("a world drawn for one video", () => {
  it("covers every style on offer, flat and 3D", () => expect(styles).toEqual(offeredStyles(FIRST_PARTY_STYLE_DATA)));

  it.each([["dentist", DENTIST], ["warehouse", WAREHOUSE], ["pizzeria", PIZZERIA], ["cave", CAVE]])("the %s is valid", (_, w) => {
    expect(WorldSchema.safeParse(w).success).toBe(true);
    const mid = styles.find((s) => s.slug === "mid-century")!;
    expect(checkWorld(w, mid.catalog)).toEqual([]);
  });

  it.each(styles.map((s) => [s.slug, s.catalog.characters[0]!.id] as const))("%s plans people in it, dressed for it", (slug, like) => {
    const world = { ...DENTIST, people: [{ ...DENTIST.people[0]!, like }] };
    const list = { ...inDentist(slug, "hygienist"), world };
    const names = hitmapAt(plannerFor(list), list, "A", 20).objects.map((o) => o.name);
    expect(names).toContain("hygienist");
  });

  it("draws hair, furs and a cape on the style's own people, with the face on top", () => {
    const builder = CAST.find((c) => c.id === "builder")!.spec;
    const [caveman, knight] = CAVE.people;
    const st = { g: gestureOf("chest", "neutral"), facing: 1 as const };
    const drawn = (w: WorldPerson | undefined) => figureParts(dressFigure(builder, w!), LOOK, st);
    const { wear: _, ...dressedOnly } = caveman!;
    const plain = drawn(dressedOnly);
    expect(drawn(caveman).body.length).toBeGreaterThan(plain.body.length);
    expect(drawn(caveman).behind).toHaveLength(plain.behind.length);
    expect(drawn(knight).behind.length).toBeGreaterThan(plain.behind.length);
    const { head, face } = drawn(caveman);
    expect(head.slice(-face.length)).toEqual(face);
    expect(head.length).toBeGreaterThan(plain.head.length);
  });

  it("lays out repeats and used objects", () => {
    const row = drawWorld([{ k: "use", id: "a", x: 100, y: 0, s: 2, n: 3, dx: 50 }], new Map([["a", drawWorld([{ k: "box", x: 0, y: 0, w: 10, h: 10, c: "wood" }])]]));
    expect(row.map((s) => bounds(s.p).x0)).toEqual([100, 150, 200]);
    expect(bounds(row[0]!.p).x1).toBe(120);
  });

  it("puts a desk in front of whoever stands behind one, and nobody else", () => {
    const { dental_reception, dental_room } = placesOf(DENTIST);
    expect(dental_reception!.front!.length).toBeGreaterThan(0);
    expect(dental_room!.front).toBeUndefined();
  });

  it("takes off what does not go with the new clothes", () => {
    const builder = CAST.find((c) => c.id === "builder")!.spec;
    expect(dressFigure(builder, { outfit: "lab_coat", color: "accent2" })).toMatchObject({ outfit: "coat", top: "white", skin: builder.skin });
    expect(dressFigure(builder, { outfit: "lab_coat", color: "accent2" }).hat).toBeUndefined();
  });

  it("draws a clip again when a drawing in it changes, and only then", () => {
    const list = inDentist("mid-century", "hygienist");
    const keys = (l: ShotList) => clipPlan(l, "A", { packVersion: "x", resolution: "540x960" }).map((c) => c.key);
    const change = (id: string) => ({ ...list, world: { ...DENTIST, places: DENTIST.places.map((p) => (p.id === id ? { ...p, floor: "wood" as const } : p)) } });
    expect(keys(change("dental_room"))).not.toEqual(keys(list));
    expect(keys(change("dental_reception"))).toEqual(keys(list));
  });

  it.each([["dentist", DENTIST], ["warehouse", WAREHOUSE], ["pizzeria", PIZZERIA]])("gives every shape of the %s real depth", (_, w) => {
    const { places, objects } = madeOf(w);
    expect(Object.keys(places)).toEqual(w.places.map((p) => p.id));
    expect(Object.keys(objects)).toEqual(w.objects.map((o) => o.id));
    const solids = [...Object.values(places).flatMap((p) => [...p.back.flat(), ...p.things.flatMap((t) => t.solids)]), ...Object.values(objects).flatMap((o) => o.solids)];
    expect(solids.length).toBeGreaterThan(0);
    for (const s of solids) {
      expect(s.z1).toBeGreaterThan(s.z0);
      expect(s.p.flat().every(Number.isFinite)).toBe(true);
    }
    for (const t of Object.values(places).flatMap((p) => p.things)) expect(t.at[2]).toBeGreaterThan(ROOM.wall);
  });

  it.each(["paper-pop-up", "style-short"])("%s seats, lays down and aims at people in drawn places", (slug) => {
    const like = styles.find((s) => s.slug === slug)!.catalog.characters[0]!.id;
    const at = (world: ShotList["world"], set: string): { w: number; h: number } => {
      const list = { ...inDentist(slug, like), world };
      const moved = { ...list, shots: list.shots.map((s) => ({ ...s, set, cast: [{ char: like, at: [0, 0], pose: "chest", face: "neutral" }] })) } as ShotList;
      const o = hitmapAt(plannerFor(moved), moved, "A", 30).objects.find((x) => x.name === like)!;
      return o.box;
    };
    const asleep = at(WAREHOUSE, "driver_bed");
    expect(asleep.w).toBeGreaterThan(asleep.h);
    const seated = at(PIZZERIA, "owners_desk");
    expect(seated.h).toBeGreaterThan(seated.w);
  });
});
