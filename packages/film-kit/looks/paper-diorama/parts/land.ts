// Puts things in one place of the land. Every thing may rise at a second and fold away at another; without that it has always stood there.
import * as THREE from "three";
import { actAt, whereAt, type Cue } from "./act";
import { Board, type BoardLook } from "./board";
import { church, cottage, fencePanel, flag, pane, watchtower } from "./buildings";
import { printedMaterial, type Weather } from "./card";
import { Deer } from "./deer";
import type { FigureSpec } from "./folk";
import { begun, hash, rng, type Pt } from "./geom";
import { Kit } from "./kit";
import { mapPiece } from "./map";
import { reach, trailOf, type Trail } from "./meadow";
import { Person } from "./person";
import { folding, grows, meshOf, rising, stacks, turns, waves, type Clock, type Piece } from "./rise";
import { SEASONS } from "./seasons";
import { STEP, type Station } from "./spot";
import { crown, fir, sticks, stump } from "./trees";

/** The second of the film a thing rises, and the one it folds away. */
export interface When { up?: number; down?: number }
export interface At extends When { turn?: number; scale?: number }
export interface Folk extends FigureSpec { /** metres: 1.7 a grown person, 1.15 a child */ tall?: number }
export interface PersonOf extends When { cues?: readonly Cue[]; /** what is in their hand, drawn round (0, 0, 0) */ holds?: (k: Kit) => void; /** the hand it is in, as we see it */ hand?: "left" | "right"; /** at a table or a desk that hides their legs */ sits?: boolean }
export type Draw = (c: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
export interface PictureOf extends When { /** the middle of it */ at: readonly [number, number, number]; w: number; h: number; turn?: number; /** leans back, radians */ lean?: number; /** 0 to 1: how much it shines by itself */ glow?: number; frame?: string | null; /** pixels a metre (420) */ px?: number; /** draw it again every frame */ moves?: boolean }

const ALWAYS = -99, FIR = 2.6, ROUND = 2.3;
type Taken = readonly [number, number, number];
interface Item { pose(t: number): void; dispose?(): void }

/** Builds each kind once: trees and cottages come in a few kinds that are used again. */
export class Shed {
  private made = new Map<string, THREE.BufferGeometry>();
  constructor(readonly card: THREE.Material, readonly weather: Weather) {}
  mesh(key: string, make: () => Kit): THREE.Mesh {
    const g = this.made.get(key) ?? make().geometry();
    this.made.set(key, g);
    return meshOf(g, this.card);
  }
  dispose(): void { this.made.forEach((g) => g.dispose()); }
}

const clock = (t: number, w: When): Clock => ({ up: t - (w.up ?? ALWAYS), down: w.down === undefined ? -1 : t - w.down });

export class Land {
  readonly group = new THREE.Group();
  private items: Item[] = [];
  private taken: Taken[] = [];
  private trail: Trail | null;
  constructor(private shed: Shed, private st: Station) { this.trail = trailOf(st); this.group.position.set(st.x, 0, st.z); }

  private put(p: Piece, w: When): void {
    this.group.add(p.group);
    this.items.push({ pose: (t) => { p.pose(clock(t, w)); if (p.crown) this.leaves(p); } });
  }
  /** Leaves come and go with the season. */
  private leaves(p: Piece): void {
    const { weather } = this.shed, { mesh, y } = p.crown!, k = weather.at(this.st.x + p.group.position.x, this.st.z + p.group.position.z);
    const g = SEASONS[weather.was].leaves + (SEASONS[weather.is].leaves - SEASONS[weather.was].leaves) * k;
    mesh.visible = g > 0.02; mesh.scale.setScalar(Math.max(0.001, g)); mesh.position.y = y * (1 - g);
  }
  private take(x: number, z: number, r: number): void { this.taken.push([x, z, r]); }

  /** A dark fir, `h` metres high (2.3 to 4). White hems in winter. */
  fir(x: number, z: number, h = 3, o: At = {}): void { const v = Math.floor(hash(x, z) * 4); this.take(x, z, 0.6); this.put(grows([this.shed.mesh(`fir${v}`, () => fir(FIR, v * 13 + 5))], { x, z, turn: hash(x, z, 1) * 6, scale: h / FIR }), o); }
  /** A round tree: green, then red and rust, then bare. */
  tree(x: number, z: number, h = 2.4, o: At = {}): void {
    const v = Math.floor(hash(x, z, 2) * 6), leaves = new THREE.Group();
    leaves.add(this.shed.mesh(`crown${v}`, () => crown(ROUND, (v % 3) as 0 | 1 | 2, v * 7 + 3))); this.take(x, z, 0.8);
    this.put({ ...grows([this.shed.mesh(`sticks${v}`, () => sticks(ROUND, v * 5 + 2)), leaves], { x, z, turn: hash(x, z, 3) * 6, scale: h / ROUND }), crown: { mesh: leaves, y: ROUND * 0.6 } }, o);
  }
  stump(x: number, z: number, r = 0.18, o: When = {}): void { this.put(grows([meshOf(stump(r), this.shed.card)], { x, z }), o); }
  /** A cottage with a red roof; three kinds. */
  house(x: number, z: number, o: At & { kind?: 0 | 1 | 2 } = {}): void { const v = o.kind ?? Math.floor(hash(x, z, 4) * 3); this.take(x, z, 1.4); this.put(grows([this.shed.mesh(`house${v}`, () => cottage(v))], { x, z, turn: o.turn, scale: o.scale }), o); }
  church(x: number, z: number, o: At = {}): void { this.take(x, z, 1.4); this.put(grows([this.shed.mesh("church", church)], { x, z, turn: o.turn, scale: o.scale }), o); }
  /** A watchtower, 4 metres high. It goes up and comes down storey by storey. */
  tower(x: number, z: number, o: At = {}): void { this.take(x, z, 0.9); this.put(stacks(watchtower().map((p, i) => ({ mesh: this.shed.mesh(`tower${i}`, () => p.kit), h: p.h })), { x, z, turn: o.turn }), o); }
  flag(x: number, z: number, color = "#c03a26", o: At = {}): void { this.put(grows([meshOf(flag(color), this.shed.card)], { x, z, scale: o.scale }), o); }

  /** A wire fence along a line of points about a metre apart. Its panels rise and fall like a wave. */
  fence(line: readonly Pt[], o: When = {}): void {
    const panels = line.slice(1).map(([x1, z1], i) => {
      const [x0, z0] = line[i], mesh = this.shed.mesh(`fence${i % 3}`, () => fencePanel(1, i % 3));
      mesh.scale.set(Math.hypot(x1 - x0, z1 - z0), 0.95 + 0.1 * hash(i, 3), 1); mesh.rotation.z = 0.05 * (hash(i, 5) - 0.5);
      return { mesh, x: (x0 + x1) / 2, z: (z0 + z1) / 2, turn: -Math.atan2(z1 - z0, x1 - x0) };
    });
    this.put(waves(panels, { x: 0, z: 0 }), o);
  }
  /** The line along one side of the path: -1 left, 1 right. For a fence, or lamps, or people in a row. */
  beside(side: -1 | 1, from = 4.2, to = -15): Pt[] {
    const t = this.trail; if (!t) return [];
    const off = side * (t.w / 2 - 0.11), gap = 0.78, out: Pt[] = [];
    let run = gap;
    for (let i = 1; i < t.line.length - 1; i++) {
      const [x, z] = t.line[i], [a, b] = [t.line[i - 1], t.line[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      run += l / 2; if (run < gap || z > from || z < to) continue;
      run = 0; out.push([x - ((b[1] - a[1]) / l) * off, z + ((b[0] - a[0]) / l) * off]);
    }
    return out;
  }

  /** A deer. It stands where it stands; now and then it bends down to graze. */
  deer(x: number, z: number, o: At & { faces?: -1 | 1; antlers?: boolean; fawn?: boolean } = {}): void {
    const d = new Deer(this.shed.card, o), seed = Math.round(hash(x, z, 5) * 90), p = turns(d.group, { x, z, turn: o.turn ?? (o.faces === -1 ? Math.PI - 0.15 : 0.15), scale: o.scale ?? (o.fawn ? 0.75 : 1.05) });
    this.take(x, z, 0.8); this.put(p, o); this.items.push({ pose: (t) => d.act(t, seed), dispose: () => d.dispose() });
  }
  /** `n` deer behind each other, filling the meadow round (x, z). */
  herd(x: number, z: number, n = 12, o: When = {}): void {
    for (let i = 0; i < n; i++) { const row = i % 3; this.deer(x + (Math.floor(i / 3) - (n / 3 - 1) / 2) * 1.25 + row * 0.42, z - row * 1.15 + 0.3 * Math.sin(i * 2.4), { ...(o.up === undefined ? {} : { up: o.up + i * 0.07 }), ...(o.down === undefined ? {} : { down: o.down + i * 0.05 }), faces: row === 1 ? -1 : 1, antlers: i % 4 === 1, fawn: i % 5 === 2 }); }
  }

  /** Anything else, folded from card with the Kit. It stands on y 0 and grows out of the ground. */
  thing(draw: (k: Kit) => void, x: number, z: number, o: At & { y?: number; live?: (g: THREE.Object3D, t: number) => void } = {}): void {
    const k = new Kit(); draw(k);
    const g = k.geometry(), mesh = meshOf(g, this.shed.card), p = grows([mesh], { x, z, turn: o.turn, scale: o.scale });
    p.group.position.y = o.y ?? 0; this.take(x, z, 0.5); this.put(p, o); this.items.push({ pose: (t) => o.live?.(mesh, t), dispose: () => g.dispose() });
  }
  /** A room with its front open: a floor, a back wall and two wings. Give the place `floor: ROOM`. */
  room(o: { wall?: string; trim?: string; floor?: string; high?: number; windows?: readonly (readonly [number, number])[] } & When = {}): void {
    this.thing((k) => { walls(k, o.wall ?? "#d99a6a", o.trim ?? "#b5643c", o.floor ?? "#9a6238", o.high ?? 2.75); for (const [x, y] of o.windows ?? []) pane(k, x, y, -2.0, 0.8, 0.85); }, 0, 0, o);
  }
  /** A board with words on it. `words`: [second, text] pairs; the sheet turns over when they change. No words: a little drawn landscape. */
  sign(at: readonly [number, number, number], w: number, h: number, words: readonly (readonly [number, string | null])[], o: When & { look?: BoardLook; lean?: number } = {}): void {
    const b = new Board({ at, w, h, lean: o.lean ?? 0.2 }, o.look ?? "legs", this.shed.card, this.shed.weather), group = new THREE.Group();
    group.add(b.group); this.put(grows([group], { x: 0, z: 0 }), o);
    this.items.push({ dispose: () => b.dispose(), pose: (t) => { const i = begun(words, ([a]) => a, t), now = words[Math.max(0, i)], was = words[Math.max(0, i - 1)]; b.show(was?.[1] ?? null, now?.[1] ?? null, now ? t - now[0] : 9); } });
  }
  /** Your own drawing on a card in a frame: a phone, a screen, a poster, a letter. Pixels, y down; draw it to the real layout. */
  picture(o: PictureOf, draw: Draw): void {
    const px = o.px ?? 420, canvas = Object.assign(document.createElement("canvas"), { width: Math.round(o.w * px), height: Math.round(o.h * px) }), c = canvas.getContext("2d")!, tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mat = printedMaterial(this.shed.weather, tex, { glow: o.glow ?? 0.3 }), face = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mat), g = new THREE.Group(), k = new Kit();
    face.castShadow = face.receiveShadow = true; face.position.z = 0.03; g.add(face);
    if (o.frame !== null) { k.at([0, -o.h / 2 - 0.05, -0.02], () => k.box(o.w + 0.1, o.h + 0.1, 0.06, { c: o.frame ?? "#2d2838", print: "hatch" })); g.add(meshOf(k, this.shed.card)); }
    g.position.set(0, o.at[1], 0); g.rotation.x = -(o.lean ?? 0);
    this.put(grows([g], { x: o.at[0], z: o.at[2], turn: o.turn }), o);
    let drawn = false;
    this.items.push({ dispose: () => { tex.dispose(); mat.dispose(); }, pose: (t) => { if (drawn && !o.moves) return; drawn = true; c.clearRect(0, 0, canvas.width, canvas.height); draw(c, canvas.width, canvas.height, t); tex.needsUpdate = true; } });
  }
  /** A paper map that unfolds, with little trees and a flag that pop up on it. Lay it on a table: y is the table's top. */
  map(at: readonly [number, number, number], w = 2.5, d = 1.6, o: When = {}): void { this.put(mapPiece(this.shed.card, this.shed.weather, { x: at[0], y: at[1], z: at[2], w, d, delay: 0 }), o); }

  /** Somebody. Their feet are at (x, z) until a cue sends them somewhere. */
  person(who: Folk, x: number, z: number, o: PersonOf = {}): void {
    const seed = Math.round(hash(x, z, 6) * 97), right = o.hand === "left" ? -1 : 1, cues = [...(o.cues ?? [])].sort((a, b) => a.at - b.at), kit = o.holds && new Kit();
    if (kit) o.holds!(kit);
    const p = new Person(who, this.shed.card, this.shed.weather, kit, seed, who.tall ?? 1.7, right);
    this.take(x, z, 0.7); this.group.add(p.group);
    this.items.push({ dispose: () => p.dispose(), pose: (t) => {
      const c = clock(t, o), g = rising(c.up) * (1 - folding(c.down)), w = whereAt([x, z], cues, t);
      p.group.visible = g > 0.004; if (!p.group.visible) return;
      p.pose(actAt(cues, w, { holds: !!o.holds, right, seed }, t), t);
      p.group.position.set(w.x, 0.03 * g - (o.sits ? 0.14 : 0), w.z); p.group.scale.y *= Math.max(0.001, g); p.group.rotation.y += (1 - Math.min(1, g)) * 2.6;
    } });
  }

  /** Firs, round trees, cottages and stumps behind and beside everything that already stands here. Call it last. `from`: how far back they start. */
  woods(o: { homes?: number; firs?: number; trees?: number; from?: number } = {}): void {
    const r = rng(this.st.seed * 3 + 11), back = o.from ?? (this.st.floor ? this.st.floor[1] - 0.9 : -3.3);
    const spot = (z0: number, z1: number, m: number, edge = 0): Pt | null => {
      for (let i = 0; i < 14; i++) { const z = z1 + r() * (z0 - z1), x = (r() - 0.5) * (STEP + 0.4); if (Math.abs(x) >= edge && this.clear(x, z, m)) return [x, z]; }
      return null;
    };
    const many = (n: number, z0: number, z1: number, m: number, edge: number, make: (x: number, z: number, i: number) => void): void => { for (let i = 0; i < n; i++) { const p = spot(z0, z1, m, i < 4 ? edge : 0); if (p) make(p[0], p[1], i); } };
    many(o.homes ?? 3, -9, -14.5, 1.3, 0, (x, z) => this.house(x, z, { turn: (r() - 0.5) * 1.1, scale: 1.05 }));
    many(o.firs ?? 11, back, -15, 0.62, 1.4, (x, z) => this.fir(x, z, 2.3 + r() * 1.3));
    many(o.trees ?? 7, back, -13, 0.8, 1.5, (x, z) => this.tree(x, z, 2 + r() * 0.8));
    many(5, -15, -23, 0.7, 0, (x, z, i) => (i % 2 ? this.tree(x, z, 2.4 + r() * 0.8) : this.fir(x, z, 2.6 + r() * 1.2)));
    many(5, 3, -6, 0.3, 1.9, (x, z) => this.stump(x, z, 0.11 + r() * 0.07));
  }
  /** The land beyond the first and the last place. */
  wilds(side: -1 | 1): void {
    const r = rng(this.st.seed * 5 + 31 + side);
    const many = (n: number, z0: number, z1: number, m: number, make: (x: number, z: number, i: number) => void): void => {
      for (let i = 0; i < n; i++) for (let q = 0; q < 14; q++) { const z = z1 + r() * (z0 - z1), x = side * (STEP / 2 + 0.6 + r() * (reach(z) - STEP / 2 - 0.6)); if (this.clear(x, z, m)) { make(x, z, i); break; } }
    };
    many(2, -8, -14.5, 1.3, (x, z) => this.house(x, z, { turn: (r() - 0.5) * 1.1, scale: 1.05 }));
    many(9, -2.5, -15, 0.62, (x, z) => this.fir(x, z, 2.4 + r() * 1.3)); many(6, -2, -14, 0.8, (x, z) => this.tree(x, z, 2 + r() * 0.8));
    many(7, -15, -23, 0.7, (x, z, i) => (i % 3 ? this.fir(x, z, 2.6 + r() * 1.2) : this.tree(x, z, 2.4 + r() * 0.8)));
  }
  private clear(x: number, z: number, m: number): boolean {
    const f = this.st.floor, t = this.trail;
    if (f && Math.abs(x) < f[0] + m && z > f[1] - m && z < f[2] + m) return false;
    return !this.taken.some(([a, b, q]) => Math.hypot(a - x, (b - z) * 0.8) < m + q) && !t?.line.some(([a, b], i) => Math.hypot(a - x, b - z) < (t.w / 2) * t.wide(i) + m * 0.7);
  }

  pose(t: number): void { for (const i of this.items) i.pose(t); }
  dispose(): void { for (const i of this.items) i.dispose?.(); }
}

/** Half the width of a room, and its back and front edge: `floor: ROOM`. */
export const ROOM = [2.75, -2.1, 1.55] as const;
/** Walls like a page that stands up: the back, and two wings that slope down to the front. */
function walls(k: Kit, paper: string, trim: string, floor: string, h: number): void {
  const [w, z0, z1] = [5.3, -2.06, 0.55];
  for (let i = 0; i < 9; i++) k.at([0, 0.004, -1.9 + i * 0.405], () => k.box(5.5, 0.026, 0.4, { c: floor, print: "wood" }));
  k.at([0, 0, z0], () => { k.box(w, h, 0.07, { c: paper, print: "pulp" }); k.at([0, 0, 0.05], () => k.box(w, 0.16, 0.03, { c: trim, print: "hatch" })); k.at([0, h, 0], () => k.box(w + 0.06, 0.05, 0.12, { c: "#efe2c4", hem: [1, 1] })); });
  for (let i = 0; i < 13; i++) k.at([-w / 2 + 0.2 + i * 0.408, 0.16, z0 + 0.037], () => k.box(0.06, h - 0.2, 0.004, { c: trim, print: "hatch", bare: true }));
  for (const s of [-1, 1]) k.at([s * (w / 2), 0, 0], () => k.card([[-z0, 0], [-z0, h], [-z0 - 0.9, h * 0.93], [-z1, 0.55], [-z1, 0]], 0.07, { c: paper, print: "pulp" }, { line: 0.02 }), [0, Math.PI / 2, 0]);
}
