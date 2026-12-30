// What a video's own world means to the planner and the checks: its places and objects join the style's catalog, and a
// world that could not be drawn well is sent back before anything is planned in it.
import type { StyleCatalog } from "./schemas/stylepack";
import type { World, WorldObject, WorldShape } from "./schemas/world";

/** The styles that can draw a world of its own. The 3D ones give the same flat shapes depth. */
export const WORLD_STYLES: readonly string[] = ["mid-century", "impasto", "existential", "rubber-hose", "stick-figure", "retro-anime", "watercolor", "woodblock", "folk-art", "light-painting", "paper-cutout", "paper-pop-up", "style-short"];
export const drawsWorlds = (style: string | undefined): boolean => !!style && WORLD_STYLES.includes(style);

/** The style's catalog with the video's own places and objects in front. */
export function withWorld(catalog: StyleCatalog, world: World | undefined): StyleCatalog {
  if (!world) return catalog;
  const entry = ({ id, description }: { id: string; description: string }) => ({ id, description });
  return { ...catalog, sets: [...world.places.map(entry), ...catalog.sets], characters: [...world.people.map(entry), ...catalog.characters], props: [...world.objects.map(entry), ...catalog.props] };
}

/** Places and objects replaced by id, new ones added. */
export function mergeWorld(world: World | undefined, next: { places?: World["places"] | undefined; objects?: World["objects"] | undefined; people?: World["people"] | undefined }): World | undefined {
  const put = <T extends { id: string }>(have: readonly T[], more: readonly T[]): T[] => [...have.map((h) => more.find((m) => m.id === h.id) ?? h), ...more.filter((m) => !have.some((h) => h.id === m.id))];
  const places = put(world?.places ?? [], next.places ?? []);
  return places.length ? { places, objects: put(world?.objects ?? [], next.objects ?? []), people: put(world?.people ?? [], next.people ?? []) } : world;
}

const MIN_DETAIL = 14;
const MAX_DRAWN = 1200;
const MAX_HELD = 260;
const MAX_PLACED = { w: 760, h: 900 } as const;
/** What somebody has on must stay round them, and off their face. */
const WEAR = { head: { x: 165, top: -230, bottom: 260 }, body: { x: 240, top: -80, bottom: 460 }, back: { x: 240, top: -320, bottom: 460 } } as const;
const FACE = { x: 55, y: 42 } as const;
const BOARD = { minW: 260, minH: 120, left: 60, right: 1020, top: 330, bottom: 700 } as const; // any lower and heads are in front of the words

type Box = { x0: number; y0: number; x1: number; y1: number };
function ownBox(s: Exclude<WorldShape, { k: "use" }>): Box {
  if (s.k === "box") return { x0: s.x, y0: s.y, x1: s.x + s.w, y1: s.y + s.h };
  if (s.k === "oval") return { x0: s.x - s.rx, y0: s.y - s.ry, x1: s.x + s.rx, y1: s.y + s.ry };
  const [xs, ys] = [s.p.map((q) => q[0]), s.p.map((q) => q[1])];
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
const union = (boxes: readonly Box[]): Box => ({ x0: Math.min(...boxes.map((b) => b.x0)), y0: Math.min(...boxes.map((b) => b.y0)), x1: Math.max(...boxes.map((b) => b.x1)), y1: Math.max(...boxes.map((b) => b.y1)) });

/** The box round some shapes, repeats and used objects included. Null when there is nothing. */
export function worldBox(shapes: readonly WorldShape[], objects: ReadonlyMap<string, WorldObject>): Box | null {
  const boxes = shapes.flatMap((s): Box[] => {
    let one: Box | null;
    if (s.k === "use") {
      const of = objects.get(s.id);
      const b = of ? worldBox(of.shapes, without(objects, s.id)) : null;
      const k = s.s ?? 1;
      one = b && { x0: s.x + (s.flip ? -b.x1 : b.x0) * k, x1: s.x + (s.flip ? -b.x0 : b.x1) * k, y0: s.y + b.y0 * k, y1: s.y + b.y1 * k };
    } else one = ownBox(s);
    if (!one) return [];
    const [dx, dy] = [(s.dx ?? 0) * ((s.n ?? 1) - 1), (s.dy ?? 0) * ((s.n ?? 1) - 1)];
    return [one, { x0: one.x0 + dx, x1: one.x1 + dx, y0: one.y0 + dy, y1: one.y1 + dy }];
  });
  return boxes.length ? union(boxes) : null;
}
/** An object never contains itself: what is left once it has been opened. */
export const without = (objects: ReadonlyMap<string, WorldObject>, id: string): ReadonlyMap<string, WorldObject> => new Map([...objects].filter(([k]) => k !== id));

/** How many shapes are really drawn. */
function drawn(shapes: readonly WorldShape[], objects: ReadonlyMap<string, WorldObject>): number {
  return shapes.reduce((sum, s) => sum + (s.n ?? 1) * (s.k === "use" ? drawn(objects.get(s.id)?.shapes ?? [], without(objects, s.id)) : 1), 0);
}

const NONE: ReadonlyMap<string, WorldObject> = new Map();
const holds = (p: readonly (readonly [number, number])[], x: number, y: number): boolean => {
  let on = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [[a, c], [d, e]] = [p[i]!, p[j]!]; if (c > y !== e > y && x < ((d - a) * (y - c)) / (e - c) + a) on = !on; }
  return on;
};
/** Whether a shape on the head lies over an eye. The mouth is drawn on top of a beard. */
function hidesFace(s: WorldShape): boolean {
  const spots = [[-38, 0], [38, 0], [0, 0]] as const;
  if (s.k === "poly") return spots.some(([x, y]) => holds(s.p, x, y));
  if (s.k === "box") return spots.some(([x, y]) => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h);
  return s.k === "oval" && spots.some(([x, y]) => ((x - s.x) / s.rx) ** 2 + ((y - s.y) / s.ry) ** 2 < 1);
}

/** Problems with a world, as sentences for the model. Empty = it can be drawn. */
export function checkWorld(world: World, catalog: StyleCatalog): string[] {
  const problems: string[] = [];
  const objects = new Map(world.objects.map((o) => [o.id, o]));
  const taken = new Set([...catalog.sets, ...catalog.props, ...catalog.characters].map((e) => e.id));
  const seen = new Set<string>();
  for (const { id } of [...world.objects, ...world.places, ...world.people]) {
    if (seen.has(id)) problems.push(`"${id}" is used twice: every place, object and person needs its own id.`);
    if (taken.has(id)) problems.push(`"${id}" is already in the style's catalog: give yours another id.`);
    seen.add(id);
  }
  const known = (where: string, shapes: readonly WorldShape[], not?: string) => {
    for (const s of shapes) if (s.k === "use") {
      if (!objects.has(s.id)) problems.push(`${where} uses "${s.id}", which is not one of your objects.`);
      else if (not) problems.push(`${where} uses "${s.id}": an object is drawn from plain shapes only, not from other objects.`);
    }
    for (const s of shapes) if (s.n && !s.dx && !s.dy) problems.push(`${where}: a shape has n = ${s.n} but no dx or dy, so all copies are on top of each other.`);
  };
  for (const o of world.objects) {
    known(`Object "${o.id}"`, o.shapes, o.id);
    const b = worldBox(o.shapes, without(objects, o.id));
    if (!b) continue;
    const [w, h] = [b.x1 - b.x0, b.y1 - b.y0];
    if (o.kind === "held") {
      if (Math.max(w, h) > MAX_HELD) problems.push(`Object "${o.id}" is ${Math.round(w)} x ${Math.round(h)}: a held thing is at most ${MAX_HELD} (a phone is 58 x 100).`);
      if (b.x0 > 40 || b.x1 < -40 || b.y0 > 40 || b.y1 < -40) problems.push(`Object "${o.id}" is not in the hand: the hand is at (0, 0), draw it round that point.`);
    } else {
      if (w > MAX_PLACED.w || h > MAX_PLACED.h) problems.push(`Object "${o.id}" is ${Math.round(w)} x ${Math.round(h)}: at most ${MAX_PLACED.w} x ${MAX_PLACED.h}.`);
      if (Math.abs(b.y1) > 30) problems.push(`Object "${o.id}" does not stand on its ground point: its lowest edge must be at y = 0, it is at ${Math.round(b.y1)}.`);
    }
  }
  for (const p of world.people) if (!catalog.characters.some((c) => c.id === p.like)) problems.push(`Person "${p.id}" is like "${p.like}", which is not a character of this style: ${catalog.characters.map((c) => c.id).join(", ")}.`);
  for (const p of world.people) for (const w of p.wear ?? []) {
    const b = worldBox(w.shapes, NONE)!;
    const max = WEAR[w.on];
    if (b.x0 < -max.x || b.x1 > max.x || b.y0 < max.top || b.y1 > max.bottom) problems.push(`Person "${p.id}": what is on the ${w.on} runs from x ${Math.round(b.x0)} to ${Math.round(b.x1)} and y ${Math.round(b.y0)} to ${Math.round(b.y1)}; keep it between x ${-max.x} and ${max.x} and y ${max.top} and ${max.bottom}.`);
    if (w.on === "head" && w.shapes.some(hidesFace)) problems.push(`Person "${p.id}": a shape on the head covers the face. Keep x -${FACE.x} to ${FACE.x}, y -${FACE.y} to ${FACE.y} free, and draw hair and beard as shapes round it.`);
  }
  for (const p of world.places) {
    const at = `Place "${p.id}"`;
    const all = [...p.back, ...p.mid, ...p.front];
    known(at, all);
    const n = drawn(all, objects);
    if (n < MIN_DETAIL) problems.push(`${at} has only ${n} shapes: it must read as that place at a glance. Draw at least three things that are found only there.`);
    if (n > MAX_DRAWN) problems.push(`${at} draws ${n} shapes; keep it under ${MAX_DRAWN}.`);
    if ((p.people === "sit" || p.people === "behind") && !p.desk) problems.push(`${at}: people "${p.people}" needs a desk.`);
    if (p.people === "lie" && p.outdoor) problems.push(`${at}: a bed is indoors.`);
    const b = p.board;
    if (b && (b.w < BOARD.minW || b.h < BOARD.minH || b.x < BOARD.left || b.x + b.w > BOARD.right || b.y < BOARD.top || b.y + b.h > BOARD.bottom))
      problems.push(`${at}: the board must be at least ${BOARD.minW} x ${BOARD.minH}, between x ${BOARD.left} and ${BOARD.right} and between y ${BOARD.top} and ${BOARD.bottom}.`);
  }
  return problems;
}
