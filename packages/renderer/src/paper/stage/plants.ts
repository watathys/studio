// The meadow: tufts, ferns, seed heads, flowers and fallen leaves, cut from paper by the thousand. Each kind is one
// instanced mesh per spot along the way; the shader grows them, sways them and colours them by the season.
import * as THREE from "three";
import { rng, TAU } from "../../flat/geom";
import { patchMaterial, WEATHER_GLSL, type Weather } from "./card";

type V = readonly [number, number, number];
/** Geometry with, per corner: how high up the plant it is, a shade, and its own paint (or the season's grass: w = 0, fern: w = 2). */
class Leaves {
  private pos: number[] = []; private nor: number[] = []; private how: number[] = []; private paint: number[] = [];
  tri(a: V, b: V, c: V, h: V, shade: number, paint: readonly [number, number, number, number]): void {
    const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
    if (n.y < 0) n.negate();
    n.lerp(new THREE.Vector3(0, 1, 0), 0.55).normalize(); // grass takes the light of the field it stands in
    [a, b, c].forEach((p, i) => { this.pos.push(...p); this.nor.push(n.x, n.y, n.z); this.how.push(h[i], shade); this.paint.push(...paint); });
  }
  /** A pointed blade that bends over. */
  blade(x: number, z: number, dir: number, len: number, wide: number, bend: number, shade: number, steps = 3, kind = 0): void {
    const [dx, dz] = [Math.cos(dir), Math.sin(dir)];
    const [sx, sz] = [-dz * wide, dx * wide];
    const at = (k: number): [number, number, number, number] => { const out = bend * len * k * k; return [x + dx * out, len * (k - 0.28 * bend * k * k), z + dz * out, 1 - k ** 1.6]; };
    for (let i = 0; i < steps; i++) {
      const [p, q] = [at(i / steps), at((i + 1) / steps)];
      const side = (o: typeof p, s: number): V => [o[0] + sx * s * o[3], o[1], o[2] + sz * s * o[3]];
      const [h0, h1] = [i / steps, (i + 1) / steps];
      this.tri(side(p, 1), side(p, -1), side(q, 1), [h0, h0, h1], shade, [1, 1, 1, kind]);
      if (i < steps - 1) this.tri(side(p, -1), side(q, -1), side(q, 1), [h0, h1, h1], shade, [1, 1, 1, kind]);
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("aHow", new THREE.Float32BufferAttribute(this.how, 2)); g.setAttribute("aPaint", new THREE.Float32BufferAttribute(this.paint, 4));
    return g;
  }
}
const lin = (hex: string): [number, number, number] => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

function tuft(n: number, len: number, wide: number, bend: number, seed: number): THREE.BufferGeometry {
  const r = rng(seed); const l = new Leaves();
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r(); const o = 0.06 * r(); l.blade(Math.cos(a) * o, Math.sin(a) * o, a, len * (0.55 + 0.6 * r()), wide * (0.7 + 0.6 * r()), bend * (0.4 + r()), 0.8 + 0.4 * r()); }
  return l.geometry();
}
/** Fronds: a spine with leaflets that get shorter to the tip. */
function fern(seed: number): THREE.BufferGeometry {
  const r = rng(seed); const l = new Leaves(); const fronds = 8;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * TAU + r() * 0.4; const len = 0.5 * (0.75 + 0.4 * r()); const n = 13;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const at = (k: number): V => [dx * len * k * 0.92, len * (0.95 * k - 0.82 * k * k) + 0.02, dz * len * k * 0.92];
    for (let j = 1; j < n; j++) for (const s of [1, -1]) {
      const [p, q] = [at(j / n), at((j + 0.72) / n)];
      const w = 0.135 * Math.sin(Math.PI * Math.min(1, 0.16 + (j / n) * 0.86)) * (0.9 + 0.2 * r());
      l.tri(p, q, [p[0] + dx * w * 0.45 - dz * w * s, p[1] - 0.014, p[2] + dz * w * 0.45 + dx * w * s], [0.35 + 0.5 * (j / n), 0.4 + 0.5 * (j / n), 0.75 + 0.25 * (j / n)], 0.82 + 0.3 * r(), [1, 1, 1, 2]);
    }
  }
  return l.geometry();
}
/** A rosette of broad, folded leaves. */
function star(seed: number): THREE.BufferGeometry {
  const r = rng(seed); const l = new Leaves(); const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.3; const len = 0.27 * (0.7 + 0.5 * r()); const w = 0.027 + 0.012 * r(); const rise = 0.35 + 0.5 * r();
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const p = (k: number, s: number): V => [dx * len * k - dz * w * s * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1)), len * rise * (k - 0.5 * k * k) + 0.012 + (s === 0 ? -0.006 : 0.004), dz * len * k + dx * w * s * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.1))];
    for (const s of [1, -1]) { const sh = s > 0 ? 1.12 : 0.84; l.tri(p(0, 0), p(0.45, s), p(0.5, 0), [0.45, 0.62, 0.6], sh, [1, 1, 1, 2]); l.tri(p(0.45, s), p(1, 0), p(0.5, 0), [0.62, 0.95, 0.6], sh, [1, 1, 1, 2]); }
  }
  return l.geometry();
}
/** Tall straws with a pale seed head. */
function straw(seed: number): THREE.BufferGeometry {
  const r = rng(seed); const l = new Leaves();
  for (let i = 0; i < 5; i++) {
    const a = r() * TAU; const len = 0.42 + 0.22 * r(); const b = 0.16 + 0.22 * r();
    l.blade(0.05 * r(), 0.05 * r(), a, len, 0.0055, b, 1.1, 3);
    const [x, y, z] = [Math.cos(a) * b * len, len * (1 - 0.28 * b), Math.sin(a) * b * len];
    const c: [number, number, number, number] = [...lin("#ded3a0"), 1];
    for (const t of [0, 2.1, 4.2]) { const [ox, oz] = [Math.cos(t) * 0.014, Math.sin(t) * 0.014]; l.tri([x + ox, y - 0.005, z + oz], [x - ox, y + 0.02, z - oz], [x, y + 0.085, z], [0.9, 1, 1], 0.95 + 0.15 * r(), c); l.tri([x + ox, y - 0.005, z + oz], [x, y - 0.03, z], [x - ox, y + 0.02, z - oz], [0.9, 0.9, 1], 0.9, c); }
  }
  return l.geometry();
}
function lupin(hex: string, seed: number): THREE.BufferGeometry {
  const r = rng(seed); const l = new Leaves(); const c: [number, number, number, number] = [...lin(hex), 1];
  l.blade(0, 0, 0, 0.5, 0.008, 0.05, 0.9, 2);
  for (let i = 0; i < 6; i++) l.blade(0, 0, (i / 6) * TAU, 0.17, 0.02, 0.9, 0.9, 2);
  for (let j = 0; j < 8; j++) { const y = 0.2 + j * 0.036; const w = 0.046 * (1 - j / 9.5); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + j * 0.6; const [dx, dz] = [Math.cos(a), Math.sin(a)]; l.tri([-dz * 0.016, y, dx * 0.016], [dz * 0.016, y, -dx * 0.016], [dx * w, y + 0.03, dz * w], [0.7, 0.7, 0.8], 0.7 + 0.6 * r(), c); } }
  return l.geometry();
}
function daisies(seed: number): THREE.BufferGeometry {
  const r = rng(seed); const l = new Leaves(); const [w, y]: [number, number, number, number][] = [[...lin("#f7f4e8"), 1], [...lin("#e8b92c"), 1]];
  for (let i = 0; i < 7; i++) {
    const [x, z, h] = [(r() - 0.5) * 0.34, (r() - 0.5) * 0.34, 0.14 + 0.14 * r()];
    l.blade(x, z, r() * 6, h, 0.006, 0.02, 0.9, 1);
    for (let p = 0; p < 7; p++) { const a = (p / 7) * TAU; const b = a + 0.62; const R = 0.048; l.tri([x, h, z], [x + Math.cos(a) * R, h + 0.008, z + Math.sin(a) * R], [x + Math.cos(b) * R, h + 0.008, z + Math.sin(b) * R], [0.8, 0.9, 0.9], 0.95 + 0.1 * r(), w); }
    for (let p = 0; p < 4; p++) { const a = (p / 4) * TAU; const b = a + 1.6; l.tri([x, h + 0.013, z], [x + Math.cos(a) * 0.016, h + 0.014, z + Math.sin(a) * 0.016], [x + Math.cos(b) * 0.012, h + 0.012, z + Math.sin(b) * 0.012], [1, 1, 1], 1, y); }
  }
  return l.geometry();
}
/** One fallen leaf, lying a little curled. */
function fallen(hex: string): THREE.BufferGeometry {
  const l = new Leaves(); const c: [number, number, number, number] = [...lin(hex), 1];
  l.tri([-0.045, 0.012, 0], [0, 0.008, 0.026], [0.05, 0.024, 0], [1, 1, 1], 1, c); l.tri([-0.045, 0.012, 0], [0.05, 0.024, 0], [0, 0.02, -0.026], [1, 1, 1], 0.85, c);
  return l.geometry();
}

/** Which of the season's amounts a kind follows: x grass, y flowers, z litter. */
type Follows = "x" | "y" | "z";
export interface PlantKind { id: string; make: () => THREE.BufferGeometry; /** a square metre */ dense: number; size: readonly [number, number]; follows: Follows; /** it stands in clumps of this many metres, and only this share of the ground has them */ clump: readonly [number, number]; shade?: boolean }

export const PLANTS: readonly PlantKind[] = [
  { id: "short", make: () => tuft(9, 0.18, 0.013, 0.4, 3), dense: 30, size: [0.7, 1.5], follows: "x", clump: [0.75, 0.8] },
  { id: "tuft", make: () => tuft(15, 0.34, 0.015, 0.6, 8), dense: 17, size: [0.6, 1.5], follows: "x", clump: [1.1, 0.62] },
  { id: "tall", make: () => tuft(13, 0.56, 0.0165, 0.52, 15), dense: 4.6, size: [0.65, 1.25], follows: "x", clump: [2.2, 0.5] },
  { id: "fern", make: () => fern(4), dense: 1.8, size: [0.7, 1.4], follows: "x", clump: [2.4, 0.42] },
  { id: "star", make: () => star(12), dense: 1.5, size: [0.65, 1.4], follows: "x", clump: [1.7, 0.6] },
  { id: "straw", make: () => straw(6), dense: 0.9, size: [0.7, 1.2], follows: "x", clump: [2, 0.4] },
  { id: "blue", make: () => lupin("#4037b0", 2), dense: 1.1, size: [0.8, 1.35], follows: "y", clump: [2.6, 0.42] },
  { id: "pink", make: () => lupin("#b04a94", 7), dense: 0.9, size: [0.75, 1.25], follows: "y", clump: [2.6, 0.42] },
  { id: "daisy", make: () => daisies(5), dense: 2.6, size: [0.8, 1.35], follows: "y", clump: [1.9, 0.45], shade: false },
  { id: "red_leaf", make: () => fallen("#b02014"), dense: 5, size: [0.6, 1.35], follows: "z", clump: [1.5, 0.9], shade: false },
  { id: "gold_leaf", make: () => fallen("#d8921a"), dense: 4, size: [0.6, 1.25], follows: "z", clump: [1.5, 0.9], shade: false },
];

const HEAD = (follows: Follows): string => /* glsl */ `
attribute vec2 aHow; attribute vec4 aPaint; attribute float aSeed;
uniform vec3 uRampA[4]; uniform vec3 uRampB[4]; uniform float uGrow;
varying vec3 vTone; varying float vCap;
${WEATHER_GLSL}
float amountAt(float m){ return mix(uAmtA.${follows}, uAmtB.${follows}, m); }
vec3 ramp(vec3 a, vec3 b, vec3 c, float h){ return h < .55 ? mix(a, b, h / .55) : mix(b, c, (h - .55) / .45); }
`;
/** Instances grow when their turn comes: near ones first, each with a little overshoot. */
const GROW = /* glsl */ `
vec2 root = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xz;
float m = turned(root);
float there = smoothstep(0., .1, amountAt(m) - aSeed * .98);
float g = clamp((uGrow - aSeed * .55) / .5, 0., 1.); float o = g - 1.;
there *= g <= 0. ? 0. : 1. + 2.4 * o * o * o + 1.4 * o * o;
transformed *= vec3(.4 + .6 * there, there, .4 + .6 * there) * step(.001, there);
float sway = .05 * aHow.x * aHow.x * (sin(uTime * 1.5 + root.x * 1.3 + aSeed * 5.) + .5 * sin(uTime * 2.7 + root.y * 2.1));
transformed.x += sway * .4;
`;
const TONE = /* glsl */ `
{
  vec3 a = aPaint.w > 1.5 ? ramp(uRampA[3] * .28, uRampA[3] * .85, uRampA[3] * 1.55, aHow.x) : ramp(uRampA[0], uRampA[1], uRampA[2], aHow.x);
  vec3 b = aPaint.w > 1.5 ? ramp(uRampB[3] * .28, uRampB[3] * .85, uRampB[3] * 1.55, aHow.x) : ramp(uRampB[0], uRampB[1], uRampB[2], aHow.x);
  vec3 tone = mix(a, b, m);
  float own = aPaint.w > .5 && aPaint.w < 1.5 ? 1. : 0.;
  vTone = mix(tone * (.74 + .52 * vn(root * .7 + 3.)) * (.68 + .6 * h21(root)), aPaint.rgb, own) * aHow.y;
  vCap = own > .5 ? 0. : smoothstep(.72, 1., aHow.x) * smoothstep(.5, 1., mix(uSnow.x, uSnow.y, m)) * step(.55, h21(root + aHow.y));
}
`;

export function plantMaterial(w: Weather, follows: Follows, grow: { value: number }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.userData.uniforms = { uGrow: grow };
  // a blade takes the light of the field from both sides: do not turn its normal away when its back is seen
  m.userData.upright = true;
  return patchMaterial(m, w, `paper-plant-${follows}`, HEAD(follows), GROW + TONE, "varying vec3 vTone; varying float vCap;\n",
    "float glow = 0.; diffuseColor.rgb = mix(vTone, vec3(.86, .875, .93), vCap);");
}
/** The same growth for the shadow pass. */
export function plantDepth(w: Weather, follows: Follows, grow: { value: number }): THREE.MeshDepthMaterial {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, w.u, { uGrow: grow });
    s.vertexShader = HEAD(follows) + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n${GROW}`);
  };
  d.customProgramCacheKey = () => `paper-plant-depth-${follows}`;
  return d;
}
