// What stands in each of the twelve places, and the trees and cottages round them. Pieces rise when we arrive.
import * as THREE from "three";
import { hash, rng } from "../../flat/geom";
import { STEP, type Station } from "../plan";
import { Board, type BoardLook } from "./board";
import { church, cottage, fencePanel, pane, watchtower } from "./buildings";
import type { Weather } from "./card";
import { Deer } from "./deer";
import { Kit } from "./kit";
import { madeRoom } from "./made";
import { mapPiece } from "./map";
import { trailOf, type Trail, reach } from "./meadow";
import { grows, meshOf, stacks, waves, type Piece } from "./rise";
import { awning, bench, bunting, chair, crate, disc, ink, lamp, parasol, potted, shelves, sofa, table, tyre } from "./things";
import { crown, fir, sticks, stump } from "./trees";

export interface Beast { deer: Deer; x: number; z: number; turn: number; seed: number; group: THREE.Group }
export interface Room { pieces: Piece[]; board: { board: Board; piece: Piece } | null; beasts: Beast[] }

/** Builds things once: trees and cottages come in a few kinds that are used again. */
export class Shed {
  private made = new Map<string, THREE.BufferGeometry>();
  constructor(readonly card: THREE.Material, readonly weather: Weather) {}
  mesh(key: string, make: () => Kit): THREE.Mesh {
    let g = this.made.get(key);
    if (!g) this.made.set(key, (g = make().geometry()));
    return meshOf(g, this.card);
  }
  dispose(): void { this.made.forEach((g) => g.dispose()); }
}

const FIR = 2.6; const ROUND_TREE = 2.3;
export function firPiece(s: Shed, x: number, z: number, h: number, seed: number, delay = 0): Piece {
  const v = seed % 4;
  return grows([s.mesh(`fir${v}`, () => fir(FIR, v * 13 + 5))], { x, z, turn: hash(seed) * 6, delay, scale: h / FIR });
}
export function roundTree(s: Shed, x: number, z: number, h: number, seed: number, delay = 0): Piece {
  const v = seed % 6;
  const leaves = new THREE.Group();
  leaves.add(s.mesh(`crown${v}`, () => crown(ROUND_TREE, (v % 3) as 0 | 1 | 2, v * 7 + 3)));
  const p = grows([s.mesh(`sticks${v}`, () => sticks(ROUND_TREE, v * 5 + 2)), leaves], { x, z, turn: hash(seed, 2) * 6, delay, scale: h / ROUND_TREE });
  return { ...p, crown: { mesh: leaves, y: ROUND_TREE * 0.6 } };
}
export const housePiece = (s: Shed, x: number, z: number, turn: number, seed: number, scale = 1, delay = 0): Piece =>
  grows([s.mesh(`house${seed % 3}`, () => cottage(seed % 3))], { x, z, turn, delay, scale });
export const towerPiece = (s: Shed, x: number, z: number, turn: number, delay = 0): Piece =>
  stacks(watchtower().map((p, i) => ({ mesh: s.mesh(`tower${i}`, () => p.kit), h: p.h })), { x, z, turn, delay });

export function fenceAlong(s: Shed, line: readonly (readonly [number, number])[], delay = 0): Piece {
  const panels: { mesh: THREE.Object3D; x: number; z: number; turn: number }[] = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [[x0, z0], [x1, z1]] = [line[i], line[i + 1]];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const mesh = s.mesh(`fence${i % 3}`, () => fencePanel(1, i % 3));
    mesh.scale.x = len;
    mesh.scale.y = 0.95 + 0.1 * hash(i, 3);
    mesh.rotation.z = 0.05 * (hash(i, 5) - 0.5);
    panels.push({ mesh, x: (x0 + x1) / 2, z: (z0 + z1) / 2, turn: -Math.atan2(z1 - z0, x1 - x0) });
  }
  return waves(panels, { x: 0, z: 0, delay });
}
/** A line beside a path, cut into steps the length of a fence panel. */
function beside(t: Trail, off: number, from: number, to: number): [number, number][] {
  const out: [number, number][] = [];
  const step = 0.78;
  let run = step;
  t.line.forEach(([x, z], i) => {
    if (i === 0 || i === t.line.length - 1) return;
    const [a, b] = [t.line[i - 1], t.line[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    run += l / 2;
    if (run < step || z > from || z < to) return;
    run = 0;
    out.push([x - ((b[1] - a[1]) / l) * off, z + ((b[0] - a[0]) / l) * off]);
  });
  return out;
}

/** Walls like a page that stands up: the back, and two wings that slope down to the front. */
function walls(k: Kit, paper: string, trim: string, floor: string, h = 2.75): void {
  const [w, z0, z1] = [5.3, -2.06, 0.55];
  for (let i = 0; i < 9; i++) k.at([0, 0.004, -2.1 + 0.2 + i * 0.405], () => k.box(5.5, 0.026, 0.4, { c: floor, print: "wood" }));
  k.at([0, 0, z0], () => { k.box(w, h, 0.07, { c: paper, print: "pulp" }); k.at([0, 0, 0.05], () => k.box(w, 0.16, 0.03, { c: trim, print: "hatch" })); k.at([0, h, 0], () => k.box(w + 0.06, 0.05, 0.12, { c: "#efe2c4", hem: [1, 1] })); });
  for (let i = 0; i < 13; i++) k.at([-w / 2 + 0.2 + i * 0.408, 0.16, z0 + 0.037], () => k.box(0.06, h - 0.2, 0.004, { c: trim, print: "hatch", bare: true }));
  for (const s of [-1, 1]) k.at([s * (w / 2), 0, 0], () => k.card([[-z0, 0], [-z0, h], [-z0 - 0.9, h * 0.93], [-z1, 0.55], [-z1, 0]], 0.07, { c: paper, print: "pulp" }, { line: 0.02 }), [0, Math.PI / 2, 0]);
}
const windowAt = (k: Kit, x: number, y: number, w = 0.8, h = 0.85): void => pane(k, x, y, -2.0, w, h);

type Furnish = (s: Shed, st: Station, trail: Trail | null) => { pieces: Piece[]; look?: BoardLook; beasts?: readonly [number, number, number][] };
const one = (s: Shed, fn: (k: Kit) => void, spot: { x: number; z: number; turn?: number; delay?: number; scale?: number }): Piece => { const k = new Kit(); fn(k); return grows([meshOf(k, s.card)], spot); };

const ROOMS: Readonly<Record<string, Furnish>> = {
  office: (s) => ({ look: "pinned", pieces: [
    one(s, (k) => { walls(k, "#c9d3a6", "#8f9d5f", "#b98650"); windowAt(k, 0.85, 1.15); }, { x: 0, z: 0 }),
    one(s, (k) => { table(k, 1.5, 0.74, 0.65); k.at([0.1, 0.74, -0.1], () => { k.box(0.2, 0.04, 0.16, ink("#4b434f")); k.at([0, 0.04, 0], () => { k.box(0.56, 0.38, 0.035, ink("#37313f")); k.at([0, 0.03, 0.02], () => k.box(0.5, 0.31, 0.004, { c: "#dfeecb", print: "glow", bare: true })); }, [-0.12, 0, 0]); k.at([0, 0.01, 0.24], () => k.box(0.44, 0.02, 0.14, ink("#d8cfbd"))); }); k.at([-0.5, 0.74, 0], () => { for (let i = 0; i < 4; i++) k.at([0, i * 0.045, 0], () => k.box(0.3, 0.04, 0.22, ink(["#b5402a", "#e0a93c", "#3f7f8f", "#efe3c6"][i])), [0, hash(i) - 0.5, 0]); }); }, { x: 1.2, z: -1.3, delay: 0.16 }),
    one(s, (k) => potted(k, 1.15, 3), { x: 2.25, z: -0.35, delay: 0.26 }),
    one(s, (k) => shelves(k, 0.8, 1.5, 4), { x: -2.2, z: -1.0, turn: 1.2, delay: 0.22 }),
  ] }),
  shop: (s) => ({ look: "hung", pieces: [
    one(s, (k) => walls(k, "#ead9b0", "#c2904e", "#a8703f", 2.5), { x: 0, z: 0 }),
    one(s, (k) => shelves(k, 1.5, 1.85, 2), { x: -1.65, z: -1.82, delay: 0.14 }), one(s, (k) => shelves(k, 1.5, 1.85, 9), { x: 0.05, z: -1.82, delay: 0.2 }), one(s, (k) => shelves(k, 1.4, 1.85, 5), { x: 1.7, z: -1.82, delay: 0.26 }),
    one(s, (k) => { k.box(1.7, 0.85, 0.5, ink("#8a5733", "wood")); k.at([0, 0.85, 0], () => k.box(1.84, 0.06, 0.62, ink("#c48d56", "wood"))); k.at([0.5, 0.91, 0], () => { k.box(0.34, 0.2, 0.28, ink("#b5402a")); k.at([0, 0.2, -0.06], () => k.box(0.3, 0.14, 0.1, ink("#3b3340"))); }); for (let i = 0; i < 3; i++) k.at([-0.62 + i * 0.2, 0.91, 0.05], () => k.box(0.13, 0.15, 0.13, ink(["#e0a93c", "#4f8f3a", "#c5482c"][i]))); }, { x: 1.55, z: -0.75, delay: 0.3 }),
    one(s, (k) => { for (const x of [-1.95, 1.95]) k.bar([x, 0, -0.85], [x, 2.62, -0.85], 0.09, ink("#7d4d2e")); k.at([0, 2.5, -0.85], () => { k.box(4.1, 0.1, 0.1, ink("#7d4d2e")); awning(k, 4.1, 0.55, 0.32, "#b5301f", "#f3e7ca"); }); }, { x: 0, z: 0, delay: 0.36 }),
    one(s, (k) => { crate(k, 0.6, 0.34, 0.44); for (let i = 0; i < 9; i++) k.ball([-0.2 + (i % 3) * 0.2, 0.38 + 0.03 * hash(i), -0.13 + Math.floor(i / 3) * 0.13], [0.09, 0.09, 0.09], ink(i % 2 ? "#c5321c" : "#e0932c"), undefined, 12); }, { x: -2.25, z: -0.2, turn: 0.3, delay: 0.4 }),
  ] }),
  cafe: (s) => ({ look: "legs", pieces: [
    one(s, (k) => { for (let i = 0; i < 8; i++) k.at([0, 0.004, -1.85 + i * 0.42], () => k.box(5.2, 0.03, 0.41, { c: "#c08b56", print: "wood" })); }, { x: 0, z: 0 }),
    one(s, (k) => { parasol(k, 1.15, 2.35); k.at([0, 0.7, 0], () => k.sheet(disc(0.5, 22), 0.04, { c: "#f0e3c4", print: "hatch", bare: true }, null)); }, { x: 1.15, z: -0.95, delay: 0.16 }),
    one(s, (k) => chair(k, "#b5402a"), { x: 0.35, z: -0.75, turn: 1.3, delay: 0.26 }), one(s, (k) => chair(k, "#3f7f8f"), { x: 2.0, z: -0.8, turn: -1.3, delay: 0.3 }),
    one(s, (k) => { for (const x of [-2.5, 2.5]) k.bar([x, 0, -1.75], [x, 2.6, -1.75], 0.08, ink("#7d4d2e")); bunting(k, [-2.5, 2.5, -1.75], [0, 2.55, -1.75]); bunting(k, [0, 2.55, -1.75], [2.5, 2.5, -1.75]); k.bar([0, 0, -1.75], [0, 2.6, -1.75], 0.07, ink("#7d4d2e")); }, { x: 0, z: 0, delay: 0.34 }),
    one(s, (k) => potted(k, 0.85, 6), { x: -2.5, z: 0.1, delay: 0.4 }),
  ] }),
  living_room: (s) => ({ look: "pinned", pieces: [
    one(s, (k) => { walls(k, "#d99a6a", "#b5643c", "#9a6238"); windowAt(k, 1.75, 1.2, 0.7, 0.8); for (const x of [1.22, 2.28]) k.at([x, 0.9, -1.95], () => k.box(0.3, 1.5, 0.05, ink("#a8321f"))); }, { x: 0, z: 0 }),
    one(s, (k) => k.sheet(disc(1, 30).map(([x, z]) => [x * 1.5, z * 0.75]), 0.02, { c: "#b4412a", print: "hatch", bare: true }, disc(1, 30).map(([x, z]) => [x * 1.58, z * 0.83])), { x: 0, z: 0.35, delay: 0.1 }),
    one(s, (k) => sofa(k, "#4f7a5a"), { x: -0.2, z: -1.35, delay: 0.16 }),
    one(s, (k) => lamp(k, 1.65, false), { x: 1.35, z: -1.45, delay: 0.26 }),
    one(s, (k) => shelves(k, 0.8, 1.3, 7), { x: -2.1, z: -1.5, turn: 0.5, delay: 0.24 }),
    one(s, (k) => potted(k, 1.05, 8), { x: 2.3, z: -0.7, delay: 0.32 }),
  ] }),
  street: (s) => ({ look: "hung", pieces: [
    housePiece(s, -2.65, -1.2, 0.75, 1, 1.12, 0), housePiece(s, 2.75, -2.4, -0.7, 2, 1.1, 0.1), housePiece(s, -2.8, -4.3, 0.7, 0, 1.15, 0.2), housePiece(s, 3.1, -5.6, -0.8, 1, 1.1, 0.26),
    grows([s.mesh("church", church)], { x: -1.9, z: -7, delay: 0.3 }),
    one(s, (k) => { k.bar([2.85, 0, -0.95], [2.85, 2.95, -0.95], 0.1, ink("#59331f")); k.bar([2.9, 2.86, -0.95], [0.1, 2.86, -0.95], 0.07, ink("#59331f")); for (const x of [0.4, 1.9]) k.bar([x, 2.86, -0.9], [x, 2.74, -0.85], 0.022, ink("#3b3340")); }, { x: 0, z: 0, delay: 0.34 }),
    one(s, (k) => lamp(k, 2.3, true), { x: -1.65, z: -0.55, delay: 0.3 }),
  ] }),
  park: (s) => ({ beasts: [[-1.6, -1.5, 1], [0.6, -2.2, -1], [1.9, -1.15, -1]], pieces: [
    one(s, bench, { x: -1.9, z: -0.35, turn: 0.35, delay: 0.12 }), roundTree(s, 2.5, -1.9, 2.5, 4, 0.1), roundTree(s, -2.8, -2.7, 2.7, 1, 0.2),
  ] }),
  stage: (s) => ({ look: "pinned", pieces: [
    one(s, (k) => { for (let i = 0; i < 8; i++) k.at([0, 0.004, -1.75 + i * 0.4], () => k.box(5.3, 0.04, 0.39, { c: "#a8703f", print: "wood" })); }, { x: 0, z: 0 }),
    one(s, (k) => {
      for (const x of [-2.5, 2.5]) k.bar([x, 0, -1.5], [x, 3.35, -1.5], 0.12, ink("#7d4d2e"));
      for (const d of [-1, 1]) for (let i = 0; i < 6; i++) { const x = d * (2.42 - i * 0.135); k.quad([x - 0.07, 0.06, -1.45 + (i % 2) * 0.09], [x + 0.07, 0.06, -1.45 + ((i + 1) % 2) * 0.09], [x + 0.07, 3.1, -1.45 + ((i + 1) % 2) * 0.09], [x - 0.07, 3.1, -1.45 + (i % 2) * 0.09], { c: i % 2 ? "#a3201a" : "#bd2d22", print: "hatch", bare: true }, 0.2, 3); }
      k.at([0, 3.3, -1.45], () => awning(k, 5, 0.16, 0.22, "#a3201a", "#bd2d22"));
    }, { x: 0, z: 0, delay: 0.18 }),
    one(s, (k) => potted(k, 0.9, 2), { x: -2.35, z: -0.4, delay: 0.3 }), one(s, (k) => potted(k, 0.9, 5), { x: 2.35, z: -0.4, delay: 0.34 }),
  ] }),
  workshop: (s) => ({ look: "slate", pieces: [
    one(s, (k) => { walls(k, "#c7a57a", "#8a5733", "#8f8274"); for (let i = 0; i < 6; i++) k.at([-2.1 + i * 0.36, 1.75 + 0.12 * hash(i), -1.98], () => { k.box(0.05, 0.42, 0.03, ink("#7d4d2e")); k.at([0, 0.36, 0.01], () => k.box(0.17 + 0.07 * hash(i, 2), 0.1, 0.05, ink(i % 2 ? "#8c8794" : "#b5402a"))); }); }, { x: 0, z: 0 }),
    one(s, (k) => { table(k, 2, 0.82, 0.65); k.at([-0.55, 0.82, 0], () => { k.box(0.4, 0.22, 0.24, ink("#b5301f")); k.at([0, 0.22, 0], () => k.box(0.22, 0.05, 0.05, ink("#3b3340"))); }); k.at([0.4, 0.82, 0.05], () => k.box(0.5, 0.08, 0.2, ink("#c48d56", "wood")), [0, 0.3, 0]); }, { x: -1.2, z: -1.45, delay: 0.16 }),
    one(s, (k) => { tyre(k, 0.34); k.at([0.16, 0, -0.2], () => tyre(k, 0.34)); }, { x: 2.15, z: -0.7, turn: -0.5, delay: 0.26 }),
    one(s, (k) => { crate(k); k.at([0.06, 0.4, 0], () => crate(k, 0.44, 0.32, 0.36), [0, 0.3, 0]); }, { x: -2.25, z: -0.25, turn: 0.4, delay: 0.3 }),
  ] }),
  idea_wall: (s) => ({ look: "legs", pieces: [one(s, (k) => stumpKit(k), { x: 2.2, z: -0.2, delay: 0.2 }), one(s, (k) => stumpKit(k, 0.15), { x: -2.3, z: 0.2, delay: 0.24 })] }),
  valley: (s, _st, t) => ({ beasts: [[-2.3, -1.3, 1], [-1.1, -2.5, 1], [-2.6, -3.3, -1]], pieces: [
    towerPiece(s, -2.35, -4.7, 0.2, 0.05), towerPiece(s, -0.75, -7.3, 0.12, 0.2),
    ...(t ? [fenceAlong(s, beside(t, -t.w / 2 + 0.12, 4.2, -15), 0.1), fenceAlong(s, beside(t, t.w / 2 - 0.1, 4.2, -15), 0.2)] : []),
  ] }),
  forest: (s, st) => ({ pieces: [
    ...[[-2.4, -1.7, 3.2], [-1.3, -3.2, 3.6], [0.4, -3.9, 3.3], [2.1, -2.2, 3.5], [1.4, -4.9, 3.8], [-2.9, -4.6, 3.7], [3.2, -4, 3.5], [-0.5, -6, 3.8]].map(([x, z, h], i) => firPiece(s, x, z, h, st.seed + i, i * 0.05)),
    roundTree(s, -0.6, -2.3, 2.2, 2, 0.2), roundTree(s, 2.8, -0.9, 2.2, 5, 0.25),
    one(s, (k) => stumpKit(k), { x: 1.25, z: -0.5, delay: 0.2 }), one(s, (k) => stumpKit(k, 0.16), { x: -1.9, z: -0.1, delay: 0.24 }),
  ] }),
  map_table: (s) => ({ look: "card", pieces: [
    one(s, (k) => table(k, 2.75, 0.78, 1.85), { x: 0, z: 0.35 }), mapPiece(s.card, s.weather, { x: 0, y: 0.79, z: 0.38, w: 2.5, d: 1.6, delay: 0.3 }),
  ] }),
};
function stumpKit(k: Kit, s = 0.2): void { k.add(stump(s)); }

/** Trees, cottages and stumps in the distance and at the edges, kept clear of people, board and path. */
function backdrop(s: Shed, st: Station, trail: Trail | null): Piece[] {
  const r = rng(st.seed * 3 + 11);
  const out: Piece[] = [];
  const taken: [number, number, number][] = [];
  const clear = (x: number, z: number, m: number): boolean => !taken.some(([a, b, q]) => Math.hypot(a - x, (b - z) * 0.8) < m + q) && !(trail && trail.line.some(([a, b]) => Math.hypot(a - x, b - z) < trail.w / 2 + m * 0.6));
  const { id, floor } = st.place;
  if (id === "valley") {
    taken.push([-2.35, -4.7, 0.9], [-0.75, -7.3, 0.9]);
    [[-3.3, -7.6], [-2.5, -9.6], [-3.6, -11.2], [-1.2, -11.8], [-2.6, -13.6]].forEach(([x, z], i) => { // the wood behind the towers
      taken.push([x, z, 0.7]);
      out.push(i % 2 ? roundTree(s, x, z, 2.9, st.seed + i, 0.1 + i * 0.05) : firPiece(s, x, z, 3.3 + r() * 0.5, st.seed + i, 0.1 + i * 0.05));
    });
  }
  if (id === "street") taken.push([-2.8, -4.3, 1.5], [3.1, -5.6, 1.5], [-1.9, -7.5, 1.3], [-2.65, -1.2, 1.5], [2.75, -2.4, 1.4]);
  const back = floor ? floor[1] - 0.9 : id === "forest" ? -6.5 : -3.3;
  const spot = (z0: number, z1: number, m: number, edge = 0): [number, number] | null => {
    for (let i = 0; i < 14; i++) {
      const z = z1 + r() * (z0 - z1);
      const x = (r() - 0.5) * (STEP + 0.4);
      if (Math.abs(x) < edge || !clear(x, z, m)) continue;
      taken.push([x, z, m]);
      return [x, z];
    }
    return null;
  };
  const homes = id === "forest" ? 0 : id === "street" ? 1 : 3;
  for (let i = 0; i < homes; i++) { const p = spot(-9, -14.5, 1.3); if (p) out.push(housePiece(s, p[0], p[1], (r() - 0.5) * 1.1, i + st.index, 1.05, 0.2 + i * 0.07)); }
  for (let i = 0; i < 11; i++) { const p = spot(back, -15, 0.62, i < 4 ? 1.4 : 0); if (p) out.push(firPiece(s, p[0], p[1], 2.3 + r() * 1.3, st.seed + i, 0.12 + r() * 0.3)); }
  for (let i = 0; i < 7; i++) { const p = spot(back, -13, 0.8, i < 3 ? 1.5 : 0); if (p) out.push(roundTree(s, p[0], p[1], 2 + r() * 0.8, st.seed + i * 5, 0.12 + r() * 0.3)); }
  for (let i = 0; i < 5; i++) { const p = spot(-15, -23, 0.7); if (p) out.push(i % 2 ? roundTree(s, p[0], p[1], 2.4 + r() * 0.8, st.seed + i, 0.2) : firPiece(s, p[0], p[1], 2.6 + r() * 1.2, st.seed + i * 3, 0.2)); }
  for (let i = 0; i < 5; i++) { const p = spot(3, -6, 0.3, 1.9); if (p && !(floor && Math.abs(p[0]) < floor[0] && p[1] > floor[1])) out.push(one(s, (k) => stumpKit(k, 0.11 + r() * 0.07), { x: p[0], z: p[1], delay: 0.3 })); }
  return out;
}

/** The woods and cottages of the open land to the left or right of a place. */
export function wilds(s: Shed, st: Station, side: -1 | 1): Piece[] {
  const r = rng(st.seed * 5 + 31 + side);
  const trail = trailOf(st);
  const taken: [number, number, number][] = [];
  const spot = (z0: number, z1: number, m: number): [number, number] | null => {
    for (let i = 0; i < 14; i++) {
      const z = z1 + r() * (z0 - z1);
      const x = side * (STEP / 2 + 0.6 + r() * (reach(z) - STEP / 2 - 0.6));
      if (taken.some(([a, b, q]) => Math.hypot(a - x, (b - z) * 0.8) < m + q)) continue;
      if (trail?.line.some(([a, b], j) => Math.hypot(a - x, b - z) < (trail.w / 2) * trail.wide(j) + m)) continue;
      taken.push([x, z, m]);
      return [x, z];
    }
    return null;
  };
  const out: Piece[] = [];
  const put = (n: number, z0: number, z1: number, m: number, make: (x: number, z: number, i: number) => Piece) => { for (let i = 0; i < n; i++) { const p = spot(z0, z1, m); if (p) out.push(make(p[0], p[1], i)); } };
  put(2, -8, -14.5, 1.3, (x, z, i) => housePiece(s, x, z, (r() - 0.5) * 1.1, i + st.index + 1, 1.05, 0.1 + i * 0.07));
  put(9, -2.5, -15, 0.62, (x, z, i) => firPiece(s, x, z, 2.4 + r() * 1.3, st.seed + i * 3, r() * 0.3));
  put(6, -2, -14, 0.8, (x, z, i) => roundTree(s, x, z, 2 + r() * 0.8, st.seed + i * 5 + 1, r() * 0.3));
  put(7, -15, -23, 0.7, (x, z, i) => (i % 3 ? firPiece(s, x, z, 2.6 + r() * 1.2, st.seed + i * 7, r() * 0.3) : roundTree(s, x, z, 2.4 + r() * 0.8, st.seed + i, r() * 0.3)));
  put(3, 2, -5, 0.3, (x, z) => one(s, (k) => stumpKit(k, 0.11 + r() * 0.07), { x, z, delay: 0.2 }));
  return out;
}

export function buildRoom(s: Shed, st: Station): Room {
  const trail = trailOf(st);
  const own = st.place.made;
  const made: ReturnType<Furnish> = own ? { look: "pinned", pieces: madeRoom(own, (fn, spot) => one(s, fn, spot), walls) } : (ROOMS[st.place.id] ?? ROOMS.park)(s, st, trail);
  const pieces = [...made.pieces, ...backdrop(s, st, trail)];
  let board: Room["board"] = null;
  if (st.place.board) {
    const b = new Board(st.place.board, made.look ?? "pinned", s.card, s.weather);
    const piece = grows([b.group], { x: 0, z: 0, delay: 0.38 });
    board = { board: b, piece };
  }
  const beasts = (made.beasts ?? []).map(([x, z, turn], i): Beast => { const deer = new Deer(s.card, { antlers: i === 1, fawn: i === 2 }); const group = new THREE.Group(); group.add(deer.group); group.position.set(x, 0, z); return { deer, x, z, turn, seed: st.seed + i * 3, group }; });
  return { pieces, board, beasts };
}
