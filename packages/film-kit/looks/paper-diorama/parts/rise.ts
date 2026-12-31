// How paper things come and go: base first, piece after piece, with a small overshoot; and back the other way.
import * as THREE from "three";
import { clamp } from "./geom";
import type { Kit } from "./kit";

const UP = 0.64;
const DOWN = 0.5;
/** Seconds since it began to rise to how much of it stands: 0, a little over 1, then 1. */
export function rising(s: number): number {
  if (s <= 0) return 0;
  const u = clamp(s / UP) - 1;
  return 1 + 2.25 * u * u * u + 1.25 * u * u;
}
export const folding = (s: number): number => { const u = clamp(s / DOWN); return u * u * (1.6 - 0.6 * u); };

/** Seconds since it rose, and since it began to fold (below 0: not yet). */
export interface Clock { up: number; down: number }
/** Part `i` of `n`, `gap` seconds apart: first up, last down. */
const amount = (c: Clock, i: number, n: number, gap: number): number => Math.max(0, rising(c.up - i * gap) * (1 - folding(c.down - (n - 1 - i) * gap)));

export interface Piece {
  group: THREE.Group;
  /** seconds after its place starts to rise */
  delay: number;
  pose(c: Clock): void;
  /** leaves that come and go with the season, and how high their middle is */
  crown?: { mesh: THREE.Object3D; y: number };
}

export const meshOf = (k: Kit | THREE.BufferGeometry, card: THREE.Material): THREE.Mesh => {
  const m = new THREE.Mesh(k instanceof THREE.BufferGeometry ? k : k.geometry(), card);
  m.castShadow = m.receiveShadow = true;
  return m;
};
interface Spot { x: number; z: number; turn?: number; delay?: number; scale?: number }
const at = (s: Spot): THREE.Group => { const g = new THREE.Group(); g.position.set(s.x, 0, s.z); g.rotation.y = s.turn ?? 0; g.scale.setScalar(s.scale ?? 1); return g; };

/** Unfolds from its base, a little tilted at first. */
export function grows(meshes: readonly THREE.Object3D[], s: Spot): Piece {
  const group = at(s);
  const inner = new THREE.Group();
  inner.add(...meshes);
  group.add(inner);
  return { group, delay: s.delay ?? 0, pose(c) {
    const g = amount(c, 0, 1, 0);
    group.visible = g > 0.004;
    const w = 0.55 + 0.45 * Math.min(1, g * 1.4);
    inner.scale.set(w, Math.max(0.001, g), w);
    inner.rotation.x = -0.5 * (1 - Math.min(1, g));
  } };
}
/** Storeys: each rises out of the one below; the roof is the first to go. */
export function stacks(parts: readonly { mesh: THREE.Object3D; h: number }[], s: Spot): Piece {
  const group = at(s);
  const floors = parts.map((p) => { const g = new THREE.Group(); g.add(p.mesh); group.add(g); return g; });
  return { group, delay: s.delay ?? 0, pose(c) {
    let y = 0;
    floors.forEach((f, i) => {
      const g = amount(c, i, parts.length, 0.24);
      f.visible = g > 0.004;
      f.position.y = y;
      f.scale.set(i ? 0.6 + 0.4 * Math.min(1, g * 1.5) : 1, Math.max(0.001, g), i ? 0.6 + 0.4 * Math.min(1, g * 1.5) : 1);
      y += parts[i].h * g;
    });
  } };
}
/** Panels hinge up out of the ground one after another, like a wave, and go down in the same order. */
export function waves(panels: readonly { mesh: THREE.Object3D; x: number; z: number; turn: number }[], s: Spot, gap = 0.075): Piece {
  const group = at(s);
  const hinges = panels.map((p) => { const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.order = "YXZ"; g.rotation.y = p.turn; g.add(p.mesh); group.add(g); return g; });
  return { group, delay: s.delay ?? 0, pose(c) {
    hinges.forEach((h, i) => { const g = Math.max(0, rising(c.up - i * gap) * (1 - folding(c.down - i * gap))); h.visible = g > 0.004; h.rotation.x = (Math.PI / 2) * (1 - g); h.position.y = 0.015; });
  } };
}
/** A flat card that turns in on its upright axis. */
export function turns(mesh: THREE.Object3D, s: Spot): Piece {
  const group = at(s);
  const inner = new THREE.Group();
  inner.add(mesh);
  group.add(inner);
  return { group, delay: s.delay ?? 0, pose(c) {
    const g = amount(c, 0, 1, 0);
    group.visible = g > 0.004;
    inner.rotation.y = (1 - g) * Math.PI * 1.5;
    inner.scale.set(1, Math.max(0.001, Math.min(1.05, g * 1.6)), 1);
  } };
}
