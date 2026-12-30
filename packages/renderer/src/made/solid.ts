// Gives flat shapes thickness. A drawing is painted back to front, so the order says what lies on what: a shape inside
// another becomes a thin piece on its face, one that only overlaps it stands proud of it, and the rest is as deep as it
// is broad. Plate pixels in (y down), metres out (y up). Pure data, shared by the 3D styles.
import { bounds, type Bounds, type Pt } from "../flat/geom";
import type { Color, Shape } from "../flat/shapes";

/** Metres a plate pixel: somebody 650 px tall is 1.7 m. */
export const M = 1.7 / 650;

/** An outline in the x-y plane, from `z0` to `z1`. */
export interface Solid { p: readonly Pt[]; c: Color; lit: boolean; z0: number; z1: number }

const INSIDE = 0.8; // this much of a shape on another one: it is a detail of it
const TOUCH = 2;
const PROUD = 0.008;
const DEPTH = { wall: { hung: 0.1, rests: 0.26, stands: 0.5, min: 0.03 }, free: { max: 0.32, min: 0.012 } } as const;

interface Flat { s: Shape; b: Bounds; area: number; /** how broad its strokes are: a bar's width, half a square's side */ broad: number; square: boolean }

function measure(s: Shape): Flat {
  let [area, round] = [0, 0];
  s.p.forEach(([x, y], i) => { const [u, v] = s.p[(i + 1) % s.p.length]!; area += x * v - u * y; round += Math.hypot(u - x, v - y); });
  const b = bounds(s.p);
  area = Math.abs(area) / 2;
  return { s, b, area, broad: (2 * area) / Math.max(1, round), square: s.p.length === 4 && area > 0.999 * (b.x1 - b.x0) * (b.y1 - b.y0) };
}
const holds = (f: Flat, [x, y]: Pt): boolean => {
  const { b, s } = f;
  if (x < b.x0 - 0.5 || x > b.x1 + 0.5 || y < b.y0 - 0.5 || y > b.y1 + 0.5) return false;
  if (f.square) return true;
  let on = false;
  for (let i = 0, j = s.p.length - 1; i < s.p.length; j = i++) { const [[a, c], [d, e]] = [s.p[i]!, s.p[j]!]; if (c > y !== e > y && x < ((d - a) * (y - c)) / (e - c) + a) on = !on; }
  return on;
};
const boxesMeet = (a: Bounds, b: Bounds, by: number): boolean => a.x0 < b.x1 - by && b.x0 < a.x1 - by && a.y0 < b.y1 - by && b.y0 < a.y1 - by;
const meet = (a: Flat, b: Flat): boolean => boxesMeet(a.b, b.b, TOUCH) && ((a.square && b.square) || a.s.p.some((q) => holds(b, q)) || b.s.p.some((q) => holds(a, q)) || holds(b, [(a.b.x0 + a.b.x1) / 2, (a.b.y0 + a.b.y1) / 2]));
const within = (a: Flat, b: Flat): boolean => a.area <= b.area && a.s.p.filter((q) => holds(b, q)).length >= INSIDE * a.s.p.length;

const limit = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The front of every shape, metres from the wall (or from the middle of a thing that stands free). */
function fronts(list: readonly Flat[], own: (f: Flat) => number): number[] {
  const front: number[] = [];
  list.forEach((f, i) => {
    let [under, on] = [0, 0];
    for (let j = 0; j < i; j++) { if (front[j]! <= under || !meet(f, list[j]!)) continue; under = front[j]!; }
    for (let j = 0; j < i; j++) if (within(f, list[j]!)) on = Math.max(on, front[j]!);
    front.push(on ? under + (f.s.line === 0 ? PROUD : limit(f.broad * M * 0.5, 0.015, 0.1)) : Math.max(own(f), under ? under + PROUD : 0));
  });
  return front;
}
const solid = (f: Flat, z0: number, z1: number, base: number): Solid => ({ p: f.s.p.map(([x, y]): Pt => [(x - 540) * M, (base - y) * M]), c: f.s.c, lit: !!f.s.lit, z0, z1 });

/** What is on or against a wall that meets the floor at `base`; z = 0 is the wall. `behind`: how far it goes on to the back. */
export function relief(shapes: readonly Shape[], base: number, behind = 0): Solid[] {
  const list = shapes.map(measure);
  const { hung, rests, stands, min } = DEPTH.wall;
  const held = (f: Flat): boolean => list.some((o) => o !== f && o.b.x1 - o.b.x0 > (f.b.x1 - f.b.x0) * 0.8 && Math.abs(o.b.y0 - f.b.y1) < 10 && o.b.x0 < f.b.x1 && o.b.x1 > f.b.x0);
  const front = fronts(list, (f) => {
    if (f.b.y1 > base - 110) return limit(f.broad * M * 1.2, 0.12, stands);
    const shelf = f.b.x1 - f.b.x0 > 5 * (f.b.y1 - f.b.y0) && f.b.y1 - f.b.y0 < 50;
    return shelf ? rests : limit(f.broad * M * 1.2, min, held(f) ? rests - 0.02 : hung);
  });
  return list.flatMap((f, i) => { const p = cut(f.s.p, base); return p.length > 2 ? [solid({ ...f, s: { ...f.s, p } }, -behind, front[i]!, base)] : []; });
}

/** A thing you could walk round, standing on `base`: the same from the front and the back. */
export function standing(shapes: readonly Shape[], base: number): Solid[] {
  const list = shapes.map(measure);
  const front = fronts(list, (f) => limit(f.broad * M * 0.8, DEPTH.free.min, DEPTH.free.max));
  return list.map((f, i) => solid(f, -front[i]!, front[i]!, base));
}

/** The part of an outline above the floor. */
function cut(p: readonly Pt[], floor: number): Pt[] {
  if (p.every(([, y]) => y <= floor)) return [...p];
  return p.flatMap((a, i): Pt[] => {
    const b = p[(i + 1) % p.length]!;
    const cross: Pt[] = a[1] > floor !== b[1] > floor ? [[a[0] + ((b[0] - a[0]) * (floor - a[1])) / (b[1] - a[1]), floor]] : [];
    return a[1] <= floor ? [a, ...cross] : cross;
  });
}

/** Shapes that touch are one thing; the order inside each is kept. */
export function apart(shapes: readonly Shape[]): Shape[][] {
  const list = shapes.map(measure);
  const of = list.map((_, i) => i);
  const root = (i: number): number => { let r = i; while (of[r] !== r) r = of[r]!; return r; };
  list.forEach((a, i) => { for (let j = 0; j < i; j++) if (boxesMeet(a.b, list[j]!.b, -6)) of[root(i)] = root(j); });
  const groups = new Map<number, Shape[]>();
  shapes.forEach((s, i) => { const r = root(i); groups.set(r, [...(groups.get(r) ?? []), s]); });
  return [...groups.values()];
}
export const boxOf = (shapes: readonly Shape[]): Bounds => bounds(shapes.flatMap((s) => s.p));
export const isBox = (p: readonly Pt[]): Bounds | null => { const f = measure({ p, c: "wall" }); return f.square ? f.b : null; };
