// A video's own places and objects (shot list `world`), as the sets and props the flat styles draw. The system adds what
// people touch (the desk they sit at, the counter, the bed) and the windows, so those always fit the figures.
import type { World, WorldObject, WorldPlace, WorldShape } from "@lore/shared";
import { bounds } from "./geom";
import { BED, BENCH, DESK, deskTop, frame, SEAT } from "./furniture";
import { PROP_BY_ID, type FlatProp } from "./props";
import { boardOn, room, type Board, type FlatSet } from "./sets";
import { bar, blob, box, oval, poly, round, shiftShapes, type Shape } from "./shapes";

export type PropsById = Readonly<Record<string, FlatProp | undefined>>;

const FLOOR = 1290;
const FEET = 1400;
const LAMP_REACH = 420;
type Objects = ReadonlyMap<string, readonly Shape[]>;

const flipped = (shapes: readonly Shape[]): Shape[] => shapes.map((s) => ({ ...s, p: s.p.map(([x, y]) => [-x, y] as const) }));

function once(s: WorldShape, objects: Objects): Shape[] {
  if (s.k === "use") {
    const of = objects.get(s.id) ?? [];
    return shiftShapes(s.flip ? flipped(of) : of, s.x, s.y, s.s ?? 1);
  }
  const o = { ...(s.plain ? { line: 0 } : {}), ...(s.lit ? { lit: true } : {}) };
  switch (s.k) {
    case "box": { const r = Math.min(s.r ?? 0, s.w / 2, s.h / 2); return [r > 0 ? round(s.x, s.y, s.w, s.h, r, s.c, o) : box(s.x, s.y, s.w, s.h, s.c, o)]; }
    case "oval": return [oval(s.x, s.y, s.rx, s.ry, s.c, o)];
    case "poly": return [s.soft ? blob(s.p, s.c, o) : poly(s.p, s.c, o)];
    case "line": return [bar(s.p, s.w, s.c, o)];
  }
}

/** The shapes of a drawing, with every repeat and used object laid out. */
export const drawWorld = (shapes: readonly WorldShape[], objects: Objects = new Map()): Shape[] =>
  shapes.flatMap((s) => { const one = once(s, objects); return Array.from({ length: s.n ?? 1 }, (_, i) => (i ? shiftShapes(one, i * (s.dx ?? 0), i * (s.dy ?? 0)) : one)).flat(); });

function propOf(o: WorldObject): FlatProp {
  const shapes = drawWorld(o.shapes);
  const b = bounds(shapes.flatMap((s) => s.p));
  return { id: o.id, description: o.description, kind: o.kind, size: [b.x1 - b.x0, b.y1 - b.y0], draw: () => shapes };
}

function setOf(p: WorldPlace, objects: Objects): FlatSet {
  const at = p.people === "lie" ? { feetY: BED.feetY, posture: "lie" as const, head: BED.head, x: [660, 860] as const }
    : p.people === "sit" ? { feetY: SEAT, posture: "sit" as const, surface: DESK.front - 8, x: [300, 780] as const, apart: 390 }
    : p.people === "behind" ? { feetY: BENCH, surface: DESK.front - 8, x: [300, 780] as const, apart: 360 }
    : { feetY: FEET, x: [230, 850] as const };
  const desk = p.people === "sit" || p.people === "behind" ? deskTop(p.desk?.top ?? "wood", p.desk?.front ?? "woodD") : p.people === "lie" ? BED.over() : [];
  const windows = p.windows ?? [];
  const board: Board | undefined = p.board && { ...p.board, layer: "back" };
  const front = [...desk, ...drawWorld(p.front, objects)];
  return {
    id: p.id, description: p.description, outdoor: p.outdoor, floorY: FLOOR, ...at,
    bg: p.outdoor ? room("sky", p.floor).slice(0, 2) : room(p.wall, p.floor),
    back: [...windows.flatMap((w) => frame(w.x, w.y, w.w, w.h)), ...drawWorld(p.back, objects), ...(board ? boardOn(board) : [])],
    mid: [...(p.people === "lie" ? BED.behind() : []), ...drawWorld(p.mid, objects)],
    ...(front.length ? { front } : {}), ...(board ? { board } : {}), ...(windows.length ? { panes: windows } : {}),
    lamps: (p.lamps ?? []).map((l) => ({ ...l, r: LAMP_REACH, always: true })),
  };
}

export const propsOf = (world: World | undefined): PropsById => (world ? { ...PROP_BY_ID, ...Object.fromEntries(world.objects.map((o) => [o.id, propOf(o)])) } : PROP_BY_ID);

export function placesOf(world: World | undefined): Readonly<Record<string, FlatSet>> {
  if (!world) return {};
  const objects: Objects = new Map(world.objects.map((o) => [o.id, drawWorld(o.shapes)]));
  return Object.fromEntries(world.places.map((p) => [p.id, setOf(p, objects)]));
}
