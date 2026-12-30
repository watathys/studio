import { describe, expect, it } from "vitest";
import { drawingKey, DrawingSchema, joinDrawings, namesAnyone, splitWorld, type LibraryDrawing } from "./library";
import type { World } from "./schemas/world";
import { PACK } from "./validate-shotlist/fixtures";
import { checkWorld } from "./world";

const box = { k: "box", x: 0, y: 600, w: 100, h: 100, c: "wood", n: 20, dx: 50 } as const;
const crate = (w: number) => ({ id: "crate_big", kind: "placed" as const, description: "A crate.", shapes: [{ k: "box" as const, x: -w / 2, y: -80, w, h: 80, c: "wood" as const }, { k: "box" as const, x: -20, y: -70, w: 40, h: 10, c: "woodD" as const }] });
const world = (w: number, room = "store_room"): World => ({
  objects: [crate(w), { ...crate(60), id: "unused" }],
  people: [{ id: "caveman", description: "A caveman.", like: PACK.catalog.characters[0]!.id, outfit: "dress", color: "wood", wear: [{ on: "head", shapes: [{ k: "poly", c: "woodD", p: [[-110, -50], [0, -160], [110, -50]] }] }] }],
  places: [{ id: room, description: "A store room.", outdoor: false, people: "stand", wall: "wall", floor: "floor", back: [box, box, box], mid: [{ k: "use", id: "crate_big", x: 200, y: 1370 }], front: [] }],
});
const drawings = (w: World, from: string): LibraryDrawing[] => splitWorld(w).map((drawing) => ({ id: `${from}/${drawing.kind}/${drawing.item.id}`, drawing }));

describe("the drawing library", () => {
  it("takes a world apart into drawings that are complete by themselves", () => {
    const parts = splitWorld(world(100));
    expect(parts.map((d) => `${d.kind} ${d.item.id}`)).toEqual(["place store_room", "object crate_big", "object unused", "person caveman"]);
    expect(parts[0]!.kind === "place" && parts[0]!.objects.map((o) => o.id)).toEqual(["crate_big"]);
    for (const d of parts) expect(DrawingSchema.safeParse(d).success).toBe(true);
  });

  it("puts drawings of two videos together, and renames what clashes", () => {
    const list = [drawings(world(100), "a")[0]!, drawings(world(140), "b")[0]!, drawings(world(100), "a")[1]!];
    const { world: joined, names } = joinDrawings(list, PACK.catalog);
    expect(joined.places.map((p) => p.id)).toEqual(["store_room", "store_room_2"]);
    expect(joined.objects.map((o) => o.id)).toEqual(["crate_big", "crate_big_2"]);
    expect(joined.places.map((p) => p.mid[0])).toMatchObject([{ id: "crate_big" }, { id: "crate_big_2" }]);
    expect(names["a/object/crate_big"]).toBe("crate_big"); // the one its place already brought
    expect(checkWorld(joined, PACK.catalog)).toEqual([]);
  });

  it("does not take a name the style already has", () => {
    const { world: joined } = joinDrawings([drawings(world(100, PACK.catalog.sets[0]!.id), "a")[0]!], PACK.catalog);
    expect(joined.places[0]!.id).toBe(`${PACK.catalog.sets[0]!.id}_2`);
  });

  it("leaves out what no longer fits in one video", () => {
    const many = Array.from({ length: 12 }, (_, i) => drawings(world(100 + i, `room_${i}`), String(i))[0]!);
    const { world: joined, names } = joinDrawings(many, PACK.catalog);
    expect(joined.places).toHaveLength(8);
    expect(Object.keys(names)).toHaveLength(8);
  });

  it("knows the same drawing whatever order its keys are in", () => {
    expect(drawingKey({ a: 1, b: [{ c: 2, d: undefined }] })).toBe(drawingKey({ b: [{ c: 2 }], a: 1 }));
    expect(drawingKey({ a: 1 })).not.toBe(drawingKey({ a: 2 }));
  });

  it("sees a client's name in an id or a description, but not inside another word", () => {
    const [place] = splitWorld({ ...world(100), places: [{ ...world(100).places[0]!, description: "The front of Joe's Pizza. Sign: over the door." }] });
    expect(namesAnyone(place!, ["Joe's Pizza"])).toBe(true);
    expect(namesAnyone(place!, ["Oor", "Al"])).toBe(false);
    expect(namesAnyone(splitWorld(world(100, "acme_store"))[0]!, ["ACME"])).toBe(true);
  });
});

describe("a character no style has", () => {
  const wearing = (wear: NonNullable<World["people"][number]["wear"]>): string => { const w = world(100); return checkWorld({ ...w, people: [{ ...w.people[0]!, wear }] }, PACK.catalog).join("\n"); };
  it("may have hair, a beard and furs", () => expect(wearing(world(100).people[0]!.wear!)).toBe(""));
  it("must keep the face free", () => expect(wearing([{ on: "head", shapes: [{ k: "oval", x: 0, y: 0, rx: 120, ry: 120, c: "metal" }] }])).toMatch(/covers the face/));
  it("must stay round the body", () => expect(wearing([{ on: "back", shapes: [{ k: "box", x: -500, y: 0, w: 1000, h: 100, c: "accent" }] }])).toMatch(/keep it between/));
});
