// A video's own places (shot list `world`) as rooms with depth: what is on the wall, what stands on the floor, the desk
// and what is on it, the bed, the windows and lamps. The same data the flat styles draw. Metres; x right, y up, z towards
// us, 0, 0, 0 in the middle of the floor. Pure data: a plan stages people in it, each 3D style builds it in its own stuff.
import type { World, WorldObject, WorldPlace, WorldShape } from "@lore/shared";
import type { Shape } from "../flat/shapes";
import { drawWorld } from "../flat/world";
import { apart, boxOf, M, relief, standing, type Solid } from "./solid";

const FLOOR = 1290; // where wall and floor meet on the plate
const FEET = 1400;
/** The wall, where people stand, and how wide the room is. */
export const ROOM = { wall: -2, people: 0.55, half: 2.7, high: 2.85 } as const;
const COUNTER = { behind: { h: 0.84, top: 1212, edge: 1296 }, sit: { h: 0.76, top: 1212, edge: 1296 } } as const;
export const DESK = { z0: 0.98, z1: 1.52, half: 1.75, top: 0.06 } as const;
/** somebody at a desk sits this much lower */
export const SEATED = 0.14;
/** The bed: its middle, its mattress, and where the covers begin. The head end is on the left. */
export const BED = { x: -0.3, z: 0.45, long: 2.1, deep: 1, high: 0.5, covers: -0.4 } as const;

export interface Thing { solids: readonly Solid[]; at: readonly [number, number, number] }
export interface Rect3 { x: number; y: number; z: number; w: number; h: number }
export interface MadePlace {
  id: string; description: string; outdoor: boolean; people: WorldPlace["people"];
  wall: WorldPlace["wall"]; floor: WorldPlace["floor"];
  /** on the wall, in pieces from left to right; z = 0 is the wall */
  back: readonly (readonly Solid[])[];
  things: readonly Thing[];
  /** lying on the floor: outlines seen from above (x, z) */
  mats: readonly { p: readonly (readonly [number, number])[]; c: Shape["c"] }[];
  desk?: { h: number; top: Shape["c"]; front: Shape["c"] };
  board?: Rect3; windows: readonly Rect3[]; lamps: readonly (readonly [number, number, number])[];
}
export interface MadeObject { id: string; description: string; kind: WorldObject["kind"]; solids: readonly Solid[]; /** width, height, depth in metres */ size: readonly [number, number, number]; shapes: readonly Shape[] }

type Drawn = ReadonlyMap<string, readonly Shape[]>;
const SKY: ReadonlySet<string> = new Set(["sky", "cloud", "sun", "hill", "hill2"]); // both styles have a sky and a land of their own
const PIECES = 8;

const depthOf = (s: readonly Solid[]): number => Math.max(0.01, ...s.map((x) => x.z1));
const mid = (w: { x0: number; x1: number }): number => ((w.x0 + w.x1) / 2 - 540) * M;
/** Drawings are moved so that their own middle is x = 0, and stood where they were. */
const thing = (shapes: readonly Shape[], base: number, y: number, z: (deep: number, x: number, half: number) => number): Thing => {
  const b = boxOf(shapes);
  const x = mid(b);
  const solids = standing(shapes, base).map((s) => ({ ...s, p: s.p.map(([u, v]) => [u - x, v] as const) }));
  return { solids, at: [x, y, z(depthOf(solids), x, ((b.x1 - b.x0) / 2) * M)] };
};
const spread = (list: readonly WorldShape[]): WorldShape[] => list.flatMap((s) => (s.k !== "use" || !s.n ? [s] : Array.from({ length: s.n }, (_, i) => ({ ...s, n: undefined, x: s.x + i * (s.dx ?? 0), y: s.y + i * (s.dy ?? 0) }))));
/** Used objects stay whole; the rest falls apart into what touches. */
const groups = (list: readonly WorldShape[], drawn: Drawn): Shape[][] => {
  const [used, loose] = [spread(list).filter((s) => s.k === "use"), list.filter((s) => s.k !== "use")];
  return [...used.map((s) => drawWorld([s], drawn)), ...apart(drawWorld(loose, drawn))].filter((g) => g.length);
};

function onFloor(p: WorldPlace, drawn: Drawn): Pick<MadePlace, "things" | "mats"> {
  const all = groups(p.mid, drawn);
  const away = (y: number): number => ROOM.wall + ((y - FLOOR) / (FEET - FLOOR)) * (ROOM.people - ROOM.wall);
  const flat = (g: readonly Shape[]): boolean => { const b = boxOf(g); return b.y0 >= FLOOR && b.x1 - b.x0 > 2.5 * (b.y1 - b.y0); };
  const mats = all.filter(flat).flatMap((g) => g.map((s) => ({ c: s.c, p: s.p.map(([x, y]) => [(x - 540) * M, Math.min(2.4, away(y))] as const) })));
  const things = all.filter((g) => !flat(g)).map((g) => {
    const b = boxOf(g);
    const low = b.y1 < FLOOR - 60; // it hangs
    return thing(g, low ? FLOOR : b.y1, 0, (deep, x, half) => {
      const inWay = Math.abs(x) < half + 0.7;
      return Math.max(ROOM.wall + deep + 0.06, Math.min(low ? -0.9 : away(b.y1), inWay ? ROOM.people - 0.32 - deep : p.people === "lie" ? BED.z : 1.1));
    });
  });
  return { mats, things };
}

/** What is in front: on the desk, on the face of it, or, with no desk, on the floor nearer to us. */
function inFront(p: WorldPlace, drawn: Drawn): Thing[] {
  const desk = p.people === "behind" ? COUNTER.behind : p.people === "sit" ? COUNTER.sit : null;
  return groups(p.front, drawn).map((g) => {
    const b = boxOf(g);
    if (!desk) return thing(g, b.y1, 0, (deep) => 1.45 + deep);
    if (b.y0 >= desk.edge - 12) return thing(g, desk.edge, desk.h, () => DESK.z1);
    const back = Math.min(1, Math.max(0, (b.y1 - desk.top) / (desk.edge - desk.top)));
    return thing(g, b.y1, desk.h, (deep) => Math.min(DESK.z1 - 0.02 - deep, Math.max(DESK.z0 + deep, DESK.z0 + back * (DESK.z1 - DESK.z0))));
  });
}

function placeOf(p: WorldPlace, drawn: Drawn): MadePlace {
  const wall = drawWorld(p.back, drawn).filter((s) => !p.outdoor || !SKY.has(s.c));
  const solids = relief(wall, FLOOR, p.outdoor ? 0.7 : 0);
  const rect = (r: { x: number; y: number; w: number; h: number }, z: number): Rect3 => ({ x: (r.x + r.w / 2 - 540) * M, y: (FLOOR - r.y - r.h / 2) * M, z, w: r.w * M, h: r.h * M });
  const over = (r: Rect3): number => Math.max(0, ...solids.filter((s) => s.p.some(([x]) => x > r.x - r.w / 2) && s.p.some(([x]) => x < r.x + r.w / 2) && s.p.some(([, y]) => y > r.y - r.h / 2) && s.p.some(([, y]) => y < r.y + r.h / 2)).map((s) => s.z1));
  const board = p.board && rect(p.board, 0);
  const desk = p.people === "behind" || p.people === "sit" ? { h: COUNTER[p.people].h, top: p.desk?.top ?? "wood" as const, front: p.desk?.front ?? "woodD" as const } : undefined;
  const floor = onFloor(p, drawn);
  return {
    id: p.id, description: p.description, outdoor: p.outdoor, people: p.people, wall: p.wall, floor: p.floor,
    back: pieces(solids), things: [...floor.things, ...inFront(p, drawn)], mats: floor.mats,
    ...(desk ? { desk } : {}), ...(board ? { board: { ...board, z: ROOM.wall + over(board) + 0.05 } } : {}),
    windows: (p.windows ?? []).map((w) => rect(w, ROOM.wall)), lamps: (p.lamps ?? []).map((l) => [(l.x - 540) * M, (FLOOR - l.y) * M, ROOM.wall + 0.7] as const),
  };
}
/** Side by side, in at most a handful of pieces, never through the middle of a thing. */
function pieces(solids: readonly Solid[]): Solid[][] {
  const left = (s: Solid): number => Math.min(...s.p.map(([x]) => x));
  const right = (s: Solid): number => Math.max(...s.p.map(([x]) => x));
  const out: { to: number; of: Solid[] }[] = [];
  for (const s of [...solids].sort((a, b) => left(a) - left(b))) {
    const last = out[out.length - 1];
    if (last && (left(s) < last.to + 0.02 || out.length === PIECES)) { last.of.push(s); last.to = Math.max(last.to, right(s)); } else out.push({ to: right(s), of: [s] });
  }
  return out.map((o) => o.of);
}

function objectOf(o: WorldObject): MadeObject {
  const shapes = drawWorld(o.shapes);
  const b = boxOf(shapes);
  const solids = standing(shapes, 0).map((s) => ({ ...s, p: s.p.map(([x, y]) => [x + 540 * M, y] as const) }));
  return { id: o.id, description: o.description, kind: o.kind, solids, shapes, size: [(b.x1 - b.x0) * M, (b.y1 - b.y0) * M, 2 * depthOf(solids)] };
}

export interface Made { places: Readonly<Record<string, MadePlace>>; objects: Readonly<Record<string, MadeObject>> }
const NONE: Made = { places: {}, objects: {} };
const known = new WeakMap<World, Made>();
/** Every place and object of a world, worked out once. */
export function madeOf(world: World | undefined): Made {
  if (!world) return NONE;
  const made = known.get(world) ?? build(world);
  known.set(world, made);
  return made;
}
function build(world: World): Made {
  const drawn: Drawn = new Map(world.objects.map((o) => [o.id, drawWorld(o.shapes)]));
  return { places: Object.fromEntries(world.places.map((p) => [p.id, placeOf(p, drawn)])), objects: Object.fromEntries(world.objects.map((o) => [o.id, objectOf(o)])) };
}
