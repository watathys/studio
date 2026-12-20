// One spot of the meadow: the torn sheets, contour strips, tracks and the path on the ground, and the plants on them.
import * as THREE from "three";
import { clamp, hash, rng, TAU, type Pt } from "../../flat/geom";
import { STEP, type Station } from "../plan";
import { cardMaterial, type Weather } from "./card";
import { Kit, type Seasonal } from "./kit";
import { plantDepth, plantMaterial, PLANTS } from "./plants";

/** How far a spot reaches: behind what the lens is sharp on, and towards us. */
export const BACK = -23;
export const FRONT = 8;
const HALF = STEP / 2 + 0.2;
/** How far from the middle of a place its land goes on, at depth `z`: always past the edge of the widest picture. */
export const reach = (z: number): number => HALF + 1.9 + 0.36 * Math.max(0, 3 - z);
/** Far away the plants get fewer and fewer, so that the meadow has no edge there either. */
const thin = (z: number): number => { const u = clamp((-10 - z) / (-10 - BACK)); return 1 - u * u * (3 - 2 * u); };

/** A torn outline: a lumpy ellipse with small tears. */
function torn(x: number, z: number, rx: number, rz: number, seed: number, grow = 0, n = 44): Pt[] {
  return Array.from({ length: n }, (_, i): Pt => {
    const a = (i / n) * TAU;
    const lump = 1 + 0.2 * Math.sin(a * 2 + seed) + 0.13 * Math.sin(a * 5 + seed * 2.3) + 0.05 * Math.sin(a * 11 + seed) + 0.07 * (hash(i, seed) - 0.5);
    const more = grow * (0.55 + 0.9 * hash(i, seed, 4));
    return [x + Math.cos(a) * (rx * lump + more), z + Math.sin(a) * (rz * lump + more)];
  });
}

/** The line a path follows through a place, and whether a point is on it. */
export interface Trail { line: Pt[]; w: number; /** 0..1 of the width: a path across the picture narrows to a torn end */ wide: (i: number) => number }
export function trailOf(st: Station): Trail | null {
  const p = st.place.path;
  if (!p) return null;
  const [dx, dz] = [Math.sin(p.turn), -Math.cos(p.turn)];
  const across = Math.abs(Math.sin(p.turn)) > 0.8;
  const [from, to] = across ? [-HALF - 1.6, HALF + 1.6] : [-FRONT - 1, -BACK + 1];
  const mid: Pt = across ? [0, 1.9] : [p.x, 0];
  const n = 60;
  return { w: p.w, wide: (i) => (across ? Math.min(1, Math.min(i, n - i) / 14) ** 0.6 : 1), line: Array.from({ length: n + 1 }, (_, i): Pt => { const s = from + ((to - from) * i) / n; const sway = 0.14 * Math.sin(s * 0.5 + st.seed); return [mid[0] + dx * s - dz * sway, mid[1] + dz * s + dx * sway]; }) };
}
const onTrail = (t: Trail | null, x: number, z: number, more = 0): boolean => !!t && t.line.some(([a, b], i) => Math.hypot(a - x, b - z) < (t.w / 2) * t.wide(i) + more);

export class Meadow {
  readonly group = new THREE.Group();
  readonly grow = { value: 9 };
  private meshes: THREE.InstancedMesh[] = [];
  private ground: THREE.Mesh | null = null;

  /** `side` 0 is the place itself; -1 and 1 are the open land to the left and right of it. */
  constructor(st: Station, weather: Weather, card: THREE.Material = cardMaterial(weather), private side: -1 | 0 | 1 = 0) {
    const trail = trailOf(st);
    if (!side) {
      const ground = (this.ground = new THREE.Mesh(this.sheets(st, trail).geometry(), card));
      ground.receiveShadow = true;
      ground.frustumCulled = false;
      this.group.add(ground);
    }
    this.plant(st, trail, weather);
    this.group.position.set(st.x, 0, st.z);
  }

  private sheets(st: Station, trail: Trail | null): Kit {
    const k = new Kit();
    const r = rng(st.seed + 5);
    const seas = (season: Seasonal) => ({ c: "#ffffff", season, bare: true });
    // contour strips, one behind another
    for (let i = 0; i < 30; i++) {
      const z = 5 - i * 0.58 + (r() - 0.5) * 0.42;
      const [p, q] = [r() * 6, 0.1 + r() * 0.14];
      if (i % 4 === 3) continue;
      const line = Array.from({ length: 90 }, (_, j): Pt => { const x = -HALF + (j / 89) * HALF * 2; return [x, z + q * Math.sin(x * 0.9 + p) + 0.06 * Math.sin(x * 2.7 + p * 2)]; });
      const wide = 0.045 + r() * 0.075;
      k.ribbon(line, (j) => { const w = wide * (Math.sin(j * 0.31 + i * 2.2) > 0.45 ? 0 : 0.35 + 1.5 * hash(j, i, 2)); return [w, w * (0.6 + hash(j, i, 3))]; }, 0.008 + i * 0.0003, seas("strip"));
      k.ribbon(line.map(([x, zz]): Pt => [x, zz + 0.016]), (j) => { const w = wide * (Math.sin(j * 0.31 + i * 2.2) > 0.45 ? 0 : 0.35 + 1.5 * hash(j, i, 2)); return [w, w * (0.6 + hash(j, i, 3))]; }, 0.005 + i * 0.0003, seas("track"));
    }
    // a farm track: two ladders running away from us
    const tx = (r() - 0.5) * 2 + (trail ? -1.6 : 0.8);
    for (const side of [-0.23, 0.23]) {
      const line = Array.from({ length: 190 }, (_, j): Pt => { const z = 5 - j * 0.11; return [tx + side + 0.12 * Math.sin(z * 0.4 + st.seed), z]; });
      k.ribbon(line, (j) => { const w = (j % 2 ? 0.1 : 0.062) * (0.85 + 0.3 * hash(j, side)); return [w, w]; }, 0.011, seas("track"));
    }
    // torn sheets: soil and grass
    for (let i = 0; i < 11; i++) {
      const front = i < 4;
      const [x, z] = [(r() - 0.5) * HALF * 1.9, front ? 2.4 + r() * 2.4 : -1 - r() * 10];
      const [rx, rz] = [0.5 + r() * 0.75, 0.24 + r() * 0.36];
      if (onTrail(trail, x, z, rx * 0.8) || this.indoors(st, x, z, rx)) continue;
      const seed = st.seed + i * 3;
      const soil = i % 5 < 2;
      const y = 0.012 + (i % 4) * 0.008;
      k.sheet(torn(x, z, rx, rz, seed), y, { c: "#ffffff", season: soil ? "soil" : "sheet", print: soil ? "shreds" : "hatch", bare: true }, torn(x, z, rx, rz, seed, 0.04));
    }
    if (trail) {
      const w = trail.w / 2;
      const edge = (j: number, s: number) => w * trail.wide(j) * (1 + 0.1 * Math.sin(j * 0.9 + s * 2) + 0.1 * (hash(j, s, st.seed) - 0.5));
      k.ribbon(trail.line, (j) => [edge(j, 1) + 0.045, edge(j, 2) + 0.045], 0.042, { c: "#f1e8d0", bare: true });
      k.ribbon(trail.line, (j) => [edge(j, 1), edge(j, 2)], 0.052, { c: "#ffffff", season: "path", print: "grooves", bare: true });
    }
    return k;
  }

  private indoors(st: Station, x: number, z: number, more: number): boolean {
    const f = st.place.floor;
    return !!f && Math.abs(x) < f[0] + more && z > f[1] - more && z < f[2] + more;
  }

  private plant(st: Station, trail: Trail | null, weather: Weather): void {
    const { side } = this;
    const far = reach(BACK);
    const area = (side ? far - HALF : HALF * 2) * (FRONT - BACK);
    const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const up = new THREE.Vector3(0, 1, 0);
    PLANTS.forEach((kind, n) => {
      const r = rng(st.seed * 7 + n * 101 + 3 + side * 977);
      const litter = kind.follows === "z";
      const spots: [number, number, number][] = [];
      for (let i = 0; i < area * kind.dense; i++) {
        const z = BACK + r() * (FRONT - BACK);
        const x = side ? side * (HALF + r() * (far - HALF)) : (r() - 0.5) * HALF * 2;
        if (r() > thin(z) || (side && Math.abs(x) > reach(z))) continue;
        const here = 0.5 + 0.5 * Math.sin((x + st.x) / kind.clump[0] * 1.7 + n * 2.1 + Math.sin(z / kind.clump[0] + n)) * Math.cos(z / kind.clump[0] * 1.9 + n * 1.3 + x * 0.4);
        if (here > kind.clump[1] + (r() - 0.5) * 0.5 && !litter) continue;
        if (this.indoors(st, x, z, litter ? -0.4 : 0.04)) continue;
        if (!litter && onTrail(trail, x, z, -0.02)) continue;
        // people stand here, and the picture needs to see them: keep what grows in front of them low
        const stage = Math.abs(x) < 2 && z > st.place.z - 0.35 && z < st.place.z + 1.5;
        if (stage && (kind.id === "tall" || kind.id === "fern" || kind.id === "straw")) continue;
        spots.push([x, z, (kind.size[0] + r() * (kind.size[1] - kind.size[0])) * (stage && !litter ? 0.72 : 1) * (z > 2.6 ? (kind.id === "fern" ? 1.45 : 1.2) : 1)]);
      }
      const g = kind.make();
      const mesh = new THREE.InstancedMesh(g, plantMaterial(weather, kind.follows, this.grow), spots.length);
      const seeds = new Float32Array(spots.length);
      spots.forEach(([x, z, s], i) => {
        q.setFromAxisAngle(up, r() * TAU);
        const ground = litter && onTrail(trail, x, z) ? 0.055 : 0.004;
        mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, ground, z), q, new THREE.Vector3(s, s * (0.85 + r() * 0.3), s)));
        seeds[i] = r();
      });
      g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
      mesh.customDepthMaterial = plantDepth(weather, kind.follows, this.grow);
      mesh.castShadow = kind.shade !== false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.meshes.push(mesh);
      this.group.add(mesh);
    });
  }

  /** Kinds nobody could see now are not drawn. */
  show(amounts: readonly THREE.Vector4[]): void {
    this.meshes.forEach((mesh, i) => { mesh.visible = amounts.some((a) => a[PLANTS[i].follows] > 0.01); });
  }
  /** `s` seconds after this land started to grow. The sheets of paper come up with the plants. */
  age(s: number): void {
    this.grow.value = s;
    this.group.visible = s > 0;
    if (this.ground) this.ground.position.y = -0.06 * (1 - clamp(s / 0.5));
  }
  dispose(): void { this.ground?.geometry.dispose(); for (const mesh of this.meshes) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); } }
}
export const near = (v: number, a: number, b: number): number => clamp((v - a) / (b - a));
