// Birds: now and then a small flock of paper birds crosses the top of the picture. They belong to the green half of the
// year, and always come when the snow goes. Where they are is a pure function of the shots so far.
import * as THREE from "three";
import { hash, hashStr, spline, type Pt } from "../../flat/geom";
import type { PaperShot } from "../plan";
import { SEASONS } from "../seasons";
import { Kit, type Ink } from "./kit";

const FLOCK = 5;
/** Seconds after the shot starts, and seconds to cross the picture. */
const LATE = 0.7;
const CROSS = 3.4;
/** The share of green shots that have birds when the season stays the same. */
const OFTEN = 0.4;
/** Wing beats a second. */
const BEAT = 2.1;
/** They come in over the lens and fly on into the picture: 0 is at the lens, 1 at what it looks at. So their wings are seen spread. */
const FROM = 0.74; const TO = 1.12;

const green = (s: PaperShot): boolean => SEASONS[s.light].flowers > 0;
/** A flock comes with this shot: only over open land, never into a room. */
export function hasBirds(s: PaperShot): boolean {
  const { framing } = s.placed.shot.camera;
  if (!green(s) || s.station.place.floor || (framing !== "wide" && framing !== "medium")) return false;
  return SEASONS[s.was].snow > 0.5 || hash(hashStr(`${s.placed.shot.part}${s.placed.shot.id}birds`)) < OFTEN;
}

export interface BirdAt { x: number; y: number; z: number; /** which way it heads, and how long its wings are */ heading: number; size: number; /** the angle of its wings */ wing: number; roll: number }
/** The flock of one shot at a moment: in the picture's own directions, so it crosses the top wherever the lens looks. */
export function flockAt(s: PaperShot, t: number): BirdAt[] {
  const u = (t - s.a - LATE) / CROSS;
  if (!hasBirds(s) || u <= 0 || u >= 1) return [];
  const seed = hashStr(`${s.placed.shot.id}flock`);
  const way = hash(seed) < 0.5 ? -1 : 1;
  const { pos, look, span } = s.cam(s.b);
  const eye = new THREE.Vector3(...pos); const aim = new THREE.Vector3(...look);
  const ahead = aim.clone().sub(eye);
  const right = new THREE.Vector3().crossVectors(ahead, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, ahead).normalize();
  const n = 3 + Math.floor(hash(seed, 2) * (FLOCK - 2));
  return Array.from({ length: n }, (_, i) => {
    const r = (k: number) => hash(seed, i, k);
    const where = (v: number): THREE.Vector3 => {
      const depth = FROM + (TO - FROM) * v;
      const across = way * (-0.4 + 0.62 * v) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.062 + 0.02 * (r(1) - 0.5); // a loose V
      const high = 0.36 + 0.1 * v - Math.ceil(i / 2) * 0.03 - 0.02 * r(3);
      return eye.clone().addScaledVector(ahead, depth).addScaledVector(right, across * span * depth).addScaledVector(up, high * span * depth);
    };
    const p = where(u);
    const way3 = where(u + 0.01).sub(p);
    const rest = Math.max(0, Math.sin(t * 1.3 + i * 1.9)); // it beats for a while, then sails
    const beat = Math.sin((t * BEAT + r(4)) * Math.PI * 2);
    return { x: p.x, y: p.y, z: p.z, heading: Math.atan2(-way3.z, way3.x), size: 0.036 * span * (0.85 + 0.3 * r(5)), wing: 0.16 + 0.5 * beat * (1 - 0.8 * rest), roll: 0.08 * Math.sin(t * 0.9 + i) };
  });
}

const DARK: Ink = { c: "#2e2820", print: "hatch", bare: true };
/** A wing one long, hinged at z = 0. */
function wing(side: 1 | -1): Kit {
  const k = new Kit();
  const p: Pt[] = spline([[0.24, 0], [0.34, 0.42], [0.14, 0.86], [-0.22, 1.2], [-0.12, 0.72], [-0.2, 0.36], [-0.26, 0]], true, 4);
  k.at([0, 0, 0], () => k.card(p, 0.02, DARK, { line: 0.026, lineInk: "#bba883", edge: "#4a4132" }), [side * (Math.PI / 2), 0, 0]);
  return k;
}
function body(): Kit {
  const k = new Kit();
  const p: Pt[] = spline([[-0.62, 0.02], [-0.3, 0.1], [0.1, 0.12], [0.4, 0.1], [0.62, 0.02], [0.4, -0.06], [0, -0.1], [-0.35, -0.04]], true, 4);
  for (const turn of [0, Math.PI / 2]) k.at([0, 0, 0], () => k.card(p, 0.05, DARK, { line: 0, edge: "#4a4132" }), [turn, 0, 0]);
  return k;
}

export class Birds {
  readonly group = new THREE.Group();
  private birds: { all: THREE.Group; wings: THREE.Mesh[] }[];
  private made: THREE.BufferGeometry[];
  constructor(card: THREE.Material) {
    this.made = [body(), wing(1), wing(-1)].map((k) => k.geometry());
    this.birds = Array.from({ length: FLOCK * 2 }, () => {
      const all = new THREE.Group();
      const meshes = this.made.map((g) => { const m = new THREE.Mesh(g, card); m.castShadow = true; all.add(m); return m; });
      all.rotation.order = "YXZ";
      this.group.add(all);
      return { all, wings: meshes.slice(1) };
    });
  }
  /** The flock of this shot, and what is left of the last one's. */
  pose(s: PaperShot, t: number): void {
    const now = [...flockAt(s, t), ...(s.before ? flockAt(s.before, t) : [])];
    this.birds.forEach(({ all, wings }, i) => {
      const b = now[i];
      all.visible = !!b;
      if (!b) return;
      all.position.set(b.x, b.y, b.z); all.rotation.set(b.roll, b.heading, 0); all.scale.setScalar(b.size);
      wings.forEach((w, j) => { w.rotation.x = (j ? 1 : -1) * b.wing; });
    });
  }
  dispose(): void { this.made.forEach((g) => g.dispose()); }
}
