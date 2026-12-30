import { describe, expect, it } from "vitest";
import type { World } from "./schemas/world";
import { checkWorld, mergeWorld, withWorld } from "./world";
import { validateShotList } from "./validate-shotlist";
import { PACK, validShotList } from "./validate-shotlist/fixtures";

const box = { k: "box", x: 0, y: 600, w: 100, h: 100, c: "wood", n: 20, dx: 50 } as const;
const world = (over: Partial<World> = {}): World => ({
  objects: [{ id: "pizza_peel", kind: "held", description: "A pizza peel.", shapes: [{ k: "line", p: [[0, 30], [0, -80]], w: 10, c: "wood" }, { k: "oval", x: 0, y: -110, rx: 40, ry: 40, c: "wood" }] }],
  people: [{ id: "pizza_cook", description: "A pizza cook.", like: PACK.catalog.characters[0]!.id, outfit: "apron", color: "accent" }],
  places: [{ id: "pizza_kitchen", description: "A pizzeria kitchen.", outdoor: false, people: "stand", wall: "wall", floor: "floor", board: { x: 300, y: 400, w: 400, h: 200 }, back: [box, box, box], mid: [], front: [] }],
  ...over,
});
const placeWith = (over: Partial<World["places"][number]>): World => world({ places: [{ ...world().places[0]!, ...over }] });

describe("a video's own world", () => {
  it("passes when it can be drawn", () => expect(checkWorld(world(), PACK.catalog)).toEqual([]));

  it.each([
    ["an object it does not have", placeWith({ mid: [{ k: "use", id: "oven", x: 0, y: 0 }] }), /"oven", which is not one/],
    ["an empty room", placeWith({ back: [{ ...box, n: 2 }, { ...box, n: 2 }, { ...box, n: 2 }] }), /only 6 shapes/],
    ["a sign behind people's heads", placeWith({ board: { x: 300, y: 720, w: 400, h: 200 } }), /the board must be/],
    ["a counter without a counter", placeWith({ people: "behind" }), /needs a desk/],
    ["repeats on one spot", placeWith({ back: [{ ...box, dx: 0 }, box, box] }), /on top of each other/],
    ["an id the style has", placeWith({ id: PACK.catalog.sets[0]!.id }), /already in the style's catalog/],
    ["somebody like nobody", world({ people: [{ ...world().people[0]!, like: "nobody" }] }), /not a character of this style/],
    ["a thing that floats", world({ objects: [{ ...world().objects[0]!, kind: "placed", shapes: [{ k: "box", x: -40, y: -200, w: 80, h: 100, c: "wood" }, { k: "box", x: -30, y: -190, w: 60, h: 20, c: "paper" }] }] }), /lowest edge must be at y = 0/],
  ])("sends back %s", (_, w, problem) => expect(checkWorld(w, PACK.catalog).join("\n")).toMatch(problem));

  it("puts its places first in the catalog", () => expect(withWorld(PACK.catalog, world()).sets[0]!.id).toBe("pizza_kitchen"));

  it("replaces a drawing by id and adds new ones", () => {
    const next = mergeWorld(world(), { places: [{ ...world().places[0]!, floor: "wood" }, { ...world().places[0]!, id: "street_front" }] })!;
    expect(next.places.map((p) => [p.id, p.floor])).toEqual([["pizza_kitchen", "wood"], ["street_front", "floor"]]);
    expect(next.objects).toHaveLength(1);
  });

  it("lets shots use its ids, and only when the list carries it", () => {
    const list = validShotList();
    const used = { ...list, shots: list.shots.map((s, i) => (i ? s : { ...s, set: "pizza_kitchen", cast: s.cast.map((c) => ({ ...c, char: "pizza_cook", holds: "pizza_peel" })) })) };
    const unknown = (l: typeof used) => validateShotList(l, PACK).filter((e) => e.rule === "unknown-id").length;
    expect(unknown({ ...used, world: world() })).toBe(0);
    expect(unknown(used)).toBeGreaterThan(0);
  });
});
