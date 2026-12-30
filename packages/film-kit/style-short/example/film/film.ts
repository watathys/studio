// The octopus shoe (the example): one composition, hook A + body. Every time comes from the voice's words by
// index, W(i). Machinery from the Kewpie / Donpen kits (joins, dissolves on a place change, no push-ins).
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, CastSpec, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutCubic, easeInOutSine, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Motes } from '../../engine/fx2';
import { Word } from '../../types';
import { buildWorld, COURT, OctWorld } from './world';
import { O, OUTSIDE, Place, PLACES } from './kit';
import { DINNER, EnvKind, GINZA, GYM, HQ, KOBE, Look, SHOP, skyLight, TRIM, WORK } from './looks';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30; // dissolve length
export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }

export const WORDS = (words as Word[]).map((w, i) => (i ? w : { ...w, s: -0.05 }));
const frames = (s: number) => Math.round(s * 30) / 30;
/** It loops: the last word ends ~0.3 s before the last frame, no outro */
export const DURATION = frames(WORDS[WORDS.length - 1].e + 0.27);
const W = (i: number) => WORDS[i].s;

// ---------------------------------------------------------------- shots
export interface Shot {
  id: string;
  a: number;
  b: number;
  dissolve?: boolean;
  look: Look;
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void;
  blur?: number;
  shutter?: number;
  shutterMax?: number;
  grade?: (t: number) => Partial<Grade>;
  aperture?: number;
  hand?: number;
  focus?: (t: number) => number;
  part?: (t: number) => Shot;
  mix?: (t: number) => { A: Shot; B: Shot; k: number } | null;
  snaps?: [number, number][];
  /** set once the no-zoom rule has been applied to cam */
  steady?: boolean;
  /** keep this shot's move exactly as written (the loop's landing on frame 0) */
  keepMove?: boolean;
}
function join(A: Shot, B: Shot, at: number, blend = 0.9, lift = 0): Shot {
  const cam = (t: number): Cam => {
    if (t <= at - blend / 2) return A.cam(t);
    if (t >= at + blend / 2) return B.cam(t);
    const k = easeInOutCubic(remap(t, at - blend / 2, at + blend / 2));
    const ca = A.cam(t);
    const cb = B.cam(t);
    const pos = ca.pos.clone().lerp(cb.pos, k);
    pos.y += lift * Math.sin(Math.PI * k);
    return { pos, tgt: ca.tgt.clone().lerp(cb.tgt, k), fov: lerp(ca.fov ?? 50, cb.fov ?? 50, k), roll: lerp(ca.roll ?? 0, cb.roll ?? 0, k) };
  };
  const mix = (t: number): { A: Shot; B: Shot; k: number } | null => {
    if (Math.abs(t - at) < blend / 2) return { A, B, k: easeInOutCubic(remap(t, at - blend / 2, at + blend / 2)) };
    const x = t < at ? A : B;
    return x.mix ? x.mix(t) : null;
  };
  const part = (t: number): Shot => {
    const x = t < at ? A : B;
    return x.part ? x.part(t) : x;
  };
  return { ...A, id: `${A.id} + ${B.id}`, b: B.b, dissolve: A.dissolve, cam, part, mix, blur: Math.max(A.blur ?? 2, B.blur ?? 2, 3), snaps: undefined };
}
function joinAt(L: Shot[], id: string, at: number, blend = 0.9, lift = 0) {
  const i = L.findIndex((x) => x.id.startsWith(id));
  if (i < 0 || i + 1 >= L.length) throw new Error(`oct: no shot "${id}" with a shot after it`);
  const j = join(steady(L[i]), steady(L[i + 1]), at, blend, lift);
  j.steady = true;
  L.splice(i, 2, j);
}

// ---------------------------------------------------------------- camera helpers
function move(t: number, a: number, b2: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeInOutSine) {
  return p0.clone().lerp(p1, ease(remap(t, a, b2)));
}
function handheld(c: Cam, t: number, k = 1) {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.0045 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  c.roll = (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.004 * k;
  return c;
}
type Key = { t: number; pos: THREE.Vector3; tgt: THREE.Vector3; fov: number };
/** one continuous camera through keyframes, on a monotone timing (no surges at the keys) */
function keyPath(keys: Key[]) {
  const n = keys.length;
  const cp = new THREE.CatmullRomCurve3(keys.map((k) => k.pos), false, 'centripetal');
  const ct = new THREE.CatmullRomCurve3(keys.map((k) => k.tgt), false, 'centripetal');
  const xs = keys.map((k) => k.t);
  const ys = keys.map((_, i) => i / (n - 1));
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m: number[] = [d[0]];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  m.push(d[n - 2]);
  const u = (t: number) => {
    if (t <= xs[0]) return 0;
    if (t >= xs[n - 1]) return 1;
    let i = 0;
    while (t > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const s = (t - xs[i]) / h;
    const h00 = 2 * s * s * s - 3 * s * s + 1, h10 = s * s * s - 2 * s * s + s, h01 = -2 * s * s * s + 3 * s * s, h11 = s * s * s - s * s;
    return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1];
  };
  const fovAt = (t: number) => {
    if (t <= xs[0]) return keys[0].fov;
    if (t >= xs[n - 1]) return keys[n - 1].fov;
    let i = 0;
    while (t > xs[i + 1]) i++;
    return lerp(keys[i].fov, keys[i + 1].fov, easeInOutSine((t - xs[i]) / (xs[i + 1] - xs[i])));
  };
  return (t: number): Cam => {
    const k = u(t);
    return { pos: cp.getPoint(k), tgt: ct.getPoint(k), fov: fovAt(t) };
  };
}
/** a point on an arc round a centre: angle in degrees from +z towards +x, at height h */
function orbit(t: number, a: number, b2: number, c: THREE.Vector3, r: number, ang0: number, ang1: number, h0: number, h1: number) {
  const k = easeInOutSine(remap(t, a, b2));
  const ang = (lerp(ang0, ang1, k) * Math.PI) / 180;
  return V(c.x + Math.sin(ang) * r, lerp(h0, h1, k), c.z + Math.cos(ang) * r);
}
/** a straight move from p0 to p1 (and target t0 to t1) between a and b, eased gently at both ends */
function glide(a: number, b2: number, p0: THREE.Vector3, p1: THREE.Vector3, t0: THREE.Vector3, t1: THREE.Vector3, f0: number, f1 = f0) {
  return (t: number): Cam => {
    const k = easeInOutSine(remap(t, a, b2));
    return { pos: p0.clone().lerp(p1, k), tgt: t0.clone().lerp(t1, k), fov: lerp(f0, f1, k) };
  };
}
// ---------------------------------------------------------------- the cast (heads of different sizes and shapes)
const CAST = {
  oni: { body: '#3a6a9a', shirt: '#ffffff', tie: '#c8402e', hat: 'none', hatColor: '#222', hair: '#1a1210', hairStyle: 'side', height: 1.66, seed: 11, headW: 0.98, headH: 1.1, headShape: 'egg' },
  oniw: { body: '#3a6a9a', shirt: '#ffffff', tie: '#c8402e', hat: 'none', hatColor: '#222', hair: '#1a1210', hairStyle: 'side', apron: '#a8703e', height: 1.66, seed: 11, headW: 0.98, headH: 1.1, headShape: 'egg' },
  coach: { body: '#8a2a2a', shirt: '#ffffff', hat: 'cap', hatColor: '#24407e', hair: '#2a1a14', mustache: true, belly: 0.5, height: 1.82, seed: 12, headW: 1.2, headH: 1.0, headShape: 'square' },
  mom: { body: '#7a5a8a', shirt: '#f6eeda', hat: 'none', hatColor: '#222', hair: '#5a5058', hairStyle: 'bun', apron: '#f4ead6', blush: true, height: 1.5, seed: 13, headW: 1.08, headH: 0.96, headShape: 'pear' },
  p1: { body: '#d8302e', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#1a1210', hairStyle: 'curly', height: 1.74, seed: 14, headW: 0.94, headH: 1.04, shoes: '#d8302e', num: '7' },
  p2: { body: '#d8302e', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#2a1a14', hairStyle: 'mop', height: 1.62, seed: 15, headW: 1.1, headH: 0.94, headShape: 'bean', shoes: '#d8302e', num: '4' },
  p3: { body: '#d8302e', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#17110f', hairStyle: 'side', height: 1.84, seed: 16, headW: 0.86, headH: 1.18, headShape: 'egg', shoes: '#d8302e', num: '9', eyeGap: 34 },
  p4: { body: '#2f62c8', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#1a1210', hairStyle: 'swoop', height: 1.68, seed: 17, headW: 1.04, headH: 1.0, headShape: 'square', shoes: '#2f62c8', num: '5' },
  p5: { body: '#2f62c8', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#3a2214', hairStyle: 'tuft', height: 1.58, seed: 18, headW: 1.12, headH: 1.04, headShape: 'pear', shoes: '#2f62c8', num: '8' },
  c1: { body: '#c8503a', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#17110f', hairStyle: 'bun', blush: true, height: 1.56, seed: 19, headW: 0.98, headH: 0.98, shoes: '#f6d02a' },
  c2: { body: '#2f7a6a', shirt: '#ffffff', hat: 'beanie', hatColor: '#f2c230', hair: '#1a1210', height: 1.68, seed: 20, headW: 1.1, headH: 0.98, headShape: 'bean', shoes: '#f4efe4' },
  c3: { body: '#5a4a9a', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#6a3a1a', hairStyle: 'swoop', height: 1.74, seed: 21, headW: 0.94, headH: 1.12, headShape: 'egg', shoes: '#f6d02a' },
  c4: { body: '#e8b84a', shirt: '#ffffff', hat: 'cap', hatColor: '#2f62c8', hair: '#1a1210', height: 1.36, seed: 22, headW: 0.98, headH: 0.94, eyeScale: 1.15, shoes: '#d8302e' },
  c5: { body: '#8a2a4a', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#c89048', hairStyle: 'curly', blush: true, height: 1.64, seed: 23, headW: 1.02, headH: 1.0, shoes: '#2f8a5a' },
} satisfies Record<string, CastSpec>;
type Who = keyof typeof CAST;

/** a walker on a straight path (normal pace, calm face, legs from the distance walked) */
function walkTo(f: Film, who: Who, a: THREE.Vector3, z: THREE.Vector3, t: number, t0: number, speed = 1.1, extra: Partial<Pose> = {}) {
  const L = a.distanceTo(z);
  const s = Math.max(0, Math.min(L, (t - t0) * speed));
  f.put(who, a.clone().lerp(z, s / L), { face: 'smile', walk: s > 0 && s < L ? s / 1.12 : undefined, ...extra });
}
const at = (p: Place) => (x: number, y: number, z: number) => O(p, x, y, z);
/** 0 to 1 over d seconds, starting at time a */
const ease = (t: number, a: number, d = 0.3) => smoothstep(a, a + d, t);
/** a little hop: height in metres */
const hop = (t: number, a: number, d = 0.4, h = 0.16) => (t > a && t < a + d ? h * Math.sin((Math.PI * (t - a)) / d) : 0);
const SEAT = -0.4;

// ================================================================ the shot list
function film(): Shot[] {
  const L: Shot[] = [];
  const S = at('shop'), Z = at('ginza'), G = at('gym'), K = at('kobe'), B = at('work'), D2 = at('dinner'), H = at('hq');

  // ---- the picture the loop starts and ends on: an octopus in the shop, a sneaker on every arm
  const octo = (t0: number, f: Film) => {
    const t = t0 > 20 ? t0 - DURATION : t0; // the last shot runs into frame 0
    f.world.octoShop.set(V(0, 0.22, -0.5), t, { raise: 1, look: -0.5, s: 0.88 });
    f.put('oni', S(-1.0, 0, -0.35), { face: 'smile', arms: 'hips', turn: 0.6, look: 0.8 });
    f.put('c1', S(1.02, 0, -0.5), { face: 'shock', arms: 'up', turn: -0.6, look: -0.8 });
    f.put('c4', S(1.42, 0, -1.7), { face: 'laugh', arms: 'up', turn: -0.6 });
    f.put('c3', S(-1.45, 0, -1.8), { face: 'shock', arms: 'belly', turn: 0.6, look: 0.8 });
  };
  const octoCam = (t: number, a: number, b: number, g0: number, g1: number): Cam => ({ pos: orbit(t, a, b, S(0, 0, -0.4), 5.1, g0, g1, 1.45, 1.55), tgt: S(0, 1.22, -0.4), fov: 51 });
  L.push({ id: 'shop: octopus in sneakers (arc)', a: 0, b: W(5), look: SHOP, hand: 0, aperture: 0.6, keepMove: true, cam: (t) => octoCam(t, 0, W(5) + 0.3, -4, 9), act: octo });

  // ---- "shoe brands exists": tonight's flagship
  const street = (t: number, f: Film, t0: number) => {
    walkTo(f, 'c1', Z(-3.4, 0, -0.9), Z(3.4, 0, -0.9), t, t0 - 1.7, 1.0, { turn: 0.7, arms: 'hold', prop: 'bag' });
    walkTo(f, 'c2', Z(3.6, 0, -1.7), Z(-3.6, 0, -1.7), t, t0 - 1.6, 0.95, { turn: -0.7 });
    f.put('c3', Z(-0.62, 0, -2.6), { face: 'laugh', arms: 'up', turn: 0.3 });
    f.put('c4', Z(0.1, 0, -2.4), { face: 'smile', arms: 'hold', prop: 'bag', turn: -0.2 });
    f.put('c5', Z(0.95, 0, -2.9), { face: 'laugh', arms: 'belly', turn: -0.4 });
  };
  L.push({ id: 'ginza: a famous brand (track)', a: W(5), b: W(8), look: GINZA, hand: 0.8, aperture: 0, cam: glide(W(5) - 0.2, W(8) + 0.2, Z(-0.5, 1.7, 5.6), Z(0.4, 1.7, 5.6), Z(-0.1, 3.0, -4), Z(0.1, 3.0, -4), 51), act: (t, f) => street(t, f, W(5)) });
  // ---- "because of an octopus."
  L.push({
    id: 'shop: because of him (low arc)', a: W(8), b: W(12), look: SHOP, hand: 0.8, aperture: 0.8,
    cam: (t) => ({ pos: orbit(t, W(8) - 0.2, W(12) + 0.2, S(0, 0, -0.5), 4.1, 16, 3, 0.75, 0.95), tgt: S(0, 1.12, -0.5), fov: 51 }),
    act: (t, f) => {
      f.world.octoShop.set(V(0, 0.22 + hop(t, W(11), 0.4, 0.14), -0.5), t * 1.2, { raise: 1.2, look: 0.3, blink: t > W(9) && t < W(9) + 0.12 });
      f.put('c3', S(-1.55, 0, -1.2), { face: 'laugh', arms: 'up', turn: 0.6 });
      f.put('c4', S(1.5, 0, -1.2), { face: 'laugh', arms: 'up', turn: -0.6 });
    },
  });

  // ---- "It's 1949 in Kobe, Japan. Kihachiro Onitsuka starts a shoe company,"
  const open = (t: number, f: Film) => {
    f.put('oni', K(-0.36, hop(t, W(19), 0.4, 0.1), -0.75), { face: t > W(19) ? 'laugh' : 'smile', arms: 'up', armsFrom: 'hips', armsK: ease(t, W(19) - 0.1, 0.3), turn: 0.1 });
    walkTo(f, 'mom', K(-3.2, 0, 0.1), K(-1.5, 0, -0.35), t, W(14), 0.95, { turn: 0.6 });
  };
  L.push({
    id: 'kobe: 1949 (crane down)', a: W(12), b: W(17), look: KOBE, hand: 0.6, aperture: 0, keepMove: true,
    cam: keyPath([
      { t: W(12) - 0.3, pos: K(1.0, 7.0, 5.4), tgt: K(0.4, 5.6, -16), fov: 51 },
      { t: W(13) + 0.3, pos: K(0.9, 5.2, 5.0), tgt: K(0.35, 3.9, -6), fov: 51 },
      { t: W(15), pos: K(0.6, 2.4, 4.6), tgt: K(0.3, 2.0, -1.4), fov: 51 },
      { t: W(17) + 0.4, pos: K(0.4, 1.7, 4.5), tgt: K(0.26, 1.62, -1.0), fov: 51 },
    ]), act: open,
  });
  L.push({ id: 'kobe: his company (arc)', a: W(17), b: W(23), look: KOBE, hand: 0.9, aperture: 0.6, cam: (t) => ({ pos: orbit(t, W(17) - 0.2, W(23) + 0.2, K(-0.2, 0, -0.9), 4.7, 7, -8, 1.45, 1.5), tgt: K(0.12, 1.72, -0.9), fov: 51 }), act: open });
  joinAt(L, 'kobe: 1949', W(17), 0.8);

  // ---- "and his first goal is to make a basketball shoe."
  L.push({
    id: 'work: the drawing (track right)', a: W(23), b: W(33), look: WORK, hand: 0.9, aperture: 0.7,
    cam: glide(W(23) - 0.2, W(33) + 0.2, B(0.35, 1.5, 3.6), B(1.25, 1.6, 3.7), B(0.75, 1.55, -0.9), B(1.2, 1.62, -0.9), 51),
    act: (t, f) => {
      f.world.wip.visible = false;
      f.put('oniw', B(0.52, 0, -1.0), { face: t > W(31) ? 'laugh' : 'determined', arms: 'point', armsFrom: 'hips', armsK: ease(t, W(25), 0.3), turn: 0.6, look: 0.8 });
    },
  });

  // ---- "He shows his design to a high school coach. The coach throws it on the floor"
  const T0 = W(44) + 0.05, T1 = W(48) + 0.04;
  const pitch = (t: number, f: Film) => {
    f.world.cheer(t, -1);
    const has = t > W(41) + 0.25;
    const thrown = t > T0;
    f.put('oni', G(-0.6, 0, 0), {
      face: thrown ? (t > W(49) ? 'worried' : 'shock') : 'smile', turn: 0.6, look: 0.8, tilt: t > W(53) ? -0.1 : 0,
      arms: has ? (t > W(49) ? 'belly' : thrown ? 'up' : 'belly') : 'offer', armsFrom: has ? (thrown ? 'belly' : 'offer') : 'belly', armsK: has ? (thrown ? ease(t, T0, 0.2) : ease(t, W(41) + 0.25, 0.25)) : ease(t, W(34) - 0.1, 0.25), prop: has ? undefined : 'shoe',
    });
    const c = G(0.62, 0, -0.1);
    f.put('coach', c, { face: 'angry', turn: 0.6, look: thrown && t < W(52) ? 0 : 0.8, arms: thrown ? 'hips' : has ? 'hang' : 'cross', armsFrom: thrown ? 'hang' : 'cross', armsK: thrown ? ease(t, T0, 0.22) : has ? ease(t, W(41) + 0.25, 0.3) : 1 }, true);
    f.put('p3', G(-1.5, 0, -1.9), { face: has ? 'shock' : 'neutral', arms: 'down', turn: 0.5, look: 0.7 });
    f.put('p2', G(1.55, 0, -2.0), { face: has ? 'shock' : 'smile', arms: 'belly', turn: -0.5, look: -0.7 });
    // the shoe: in his raised hand, then onto the boards with one small bounce
    const s = f.world.proto;
    if (has) {
      s.visible = true;
      const hand = V(lerp(-0.1, 0.1, ease(t, W(41) + 0.25, 0.3)), lerp(1.0, 1.82, ease(t, W(41) + 0.25, 0.3)), 0.06), land = V(0.0, 0, 0.95);
      if (!thrown) { s.position.copy(hand); s.rotation.set(0, Math.PI / 2, 0.2); }
      else {
        const k = remap(t, T0, T1);
        s.position.copy(hand).lerp(land, k);
        s.position.y = t < T1 ? hand.y * (1 - k * k) : hop(t, T1, 0.3, 0.2) + hop(t, T1 + 0.3, 0.16, 0.05);
        const e = easeInOutSine(remap(t, T0, T1 + 0.3));
        s.rotation.set(0, Math.PI / 2 - 0.35 * e, 0.2 * (1 - e) - Math.PI * 2 * e);
      }
    }
    // his verdict, in a thought cloud
    const b = f.world.sandal, k = ease(t, W(55), 0.25);
    b.visible = k > 0.01;
    b.scale.setScalar(Math.max(0.01, k));
    b.position.set(0.02, 2.36 + 0.03 * Math.sin(t * 3), -0.35);
  };
  L.push({ id: 'gym: the coach (side track)', a: W(33), b: W(42), look: GYM, hand: 0.9, aperture: 0.7, cam: glide(W(33) - 0.2, W(42) + 0.2, G(-0.65, 1.45, 4.5), G(0.0, 1.5, 4.5), G(-0.1, 1.5, -0.1), G(0.04, 1.5, -0.1), 51), act: pitch });
  L.push({ id: 'gym: on the floor (arc down)', a: W(42), b: W(49) + 0.1, look: GYM, hand: 1, aperture: 0.4, cam: (t) => ({ pos: orbit(t, W(42), W(49), G(0.05, 0, 0), 4.6, 2, 13, 1.5, 1.0), tgt: G(0.08, 1.3, 0), fov: 51 }), act: pitch });
  L.push({ id: 'gym: a straw sandal (low arc)', a: W(49) + 0.1, b: W(58), look: GYM, hand: 0.9, aperture: 0.3, cam: (t) => ({ pos: orbit(t, W(49), W(58) + 0.2, G(0.05, 0, 0), 4.9, 13, -6, 1.0, 1.15), tgt: G(0.05, 1.36, 0), fov: 51 }), act: pitch });
  joinAt(L, 'gym: the coach', W(42), 0.7);
  joinAt(L, 'gym: the coach', W(49) + 0.1, 0.7);

  // ---- "But one night, while eating his mom's octopus and cucumber salad, Onitsuka notices something."
  const eat = (t: number, f: Film) => {
    const see = t > W(70) - 0.05;
    f.put('oni', D2(0.58, SEAT, -0.98), { face: t > W(78) ? 'smile' : see ? 'shock' : 'smile', arms: 'raise', prop: undefined, turn: see ? -0.35 : 0.4, look: see ? -0.8 : 0.5, tilt: see ? -0.06 : 0 }, true);
    f.put('mom', D2(-0.6, SEAT + 0.04, -0.98), { face: t > W(78) ? 'neutral' : 'laugh', arms: 'belly', turn: 0.4, look: 0.7 });
  };
  /** the morsel and its chopsticks: in his hand at the table, then up at the lens */
  const morsel = (f: Film, t: number, p: THREE.Vector3, s: number) => { f.world.bite.g.visible = true; f.world.bite.g.position.copy(p); f.world.bite.g.scale.setScalar(s); f.world.bite.set(t); };
  L.push({
    id: 'dinner: the salad (arc)', a: W(58), b: W(69), look: DINNER, hand: 0.9, aperture: 0.5,
    cam: (t) => ({ pos: orbit(t, W(58) - 0.2, W(69) + 0.2, D2(0, 0, -0.3), 4.1, -13, 4, 1.75, 1.6), tgt: D2(0, 0.82, -0.3), fov: 51 }),
    act: (t, f) => { eat(t, f); morsel(f, t, V(0.80, 1.38, -0.88), 0.9); },
  });
  L.push({
    id: 'dinner: he notices (arc)', a: W(69), b: W(72), look: DINNER, hand: 0.8, aperture: 0.9,
    cam: (t) => ({ pos: orbit(t, W(69) - 0.3, W(72) + 0.3, D2(0.62, 0, -0.9), 3.0, 0, -9, 1.35, 1.25), tgt: D2(0.66, 0.92, -0.9), fov: 50 }),
    act: (t, f) => { eat(t, f); morsel(f, t, V(0.80, 1.38, -0.88), 0.9); },
  });
  // ---- "The octopus has tiny suction cups."
  L.push({
    id: 'dinner: suction cups (insert, arc)', a: W(72), b: W(78), look: DINNER, hand: 0.5, aperture: 0.7, keepMove: true,
    cam: (t) => ({ pos: orbit(t, W(72) - 0.2, W(78) + 0.2, D2(0.3, 0, 0.35), 0.98, -13, -1, 1.16, 1.12), tgt: D2(0.3, 1.0, 0.35), fov: 50 }),
    act: (t, f) => { eat(t, f); f.put('oni', D2(0.26, SEAT - 0.2, -1.1), { face: 'shock', arms: 'down', turn: 0, look: 0 }); f.hideWho('mom'); morsel(f, t, V(0.3, 1.13, 0.35), 0.9); },
  });
  // ---- "What if a basketball shoe"
  L.push({
    id: 'dinner: the idea (pull back)', a: W(78), b: W(83), look: DINNER, hand: 0.8, aperture: 0.3,
    cam: (t) => ({ pos: orbit(t, W(78) - 0.2, W(83) + 0.2, D2(0.25, 0, -0.9), 3.8, 9, -3, 1.45, 1.55), tgt: D2(0.2, 1.28, -0.9), fov: 51 }),
    act: (t, f) => {
      eat(t, f); f.hideWho('mom'); morsel(f, t, V(0.80, 1.38, -0.88), 0.9);
      f.world.idea.visible = true; f.world.idea.scale.setScalar(Math.max(0.01, ease(t, W(79), 0.25))); f.world.idea.position.set(-0.16, 1.9 + 0.02 * Math.sin(t * 3), -0.85);
    },
  });
  joinAt(L, 'dinner: the salad', W(69), 0.8);
  // ---- "could grip the court like that?" (he pictures it: nobody can shove this player)
  L.push({
    id: 'gym: the daydream (arc)', a: W(83), b: W(89), look: GYM, hand: 0.9, aperture: 0.4,
    cam: (t) => ({ pos: orbit(t, W(83) - 0.2, W(89) + 0.2, G(0.16, 0, -0.3), 5.6, -10, 2, 1.1, 1.3), tgt: G(0.16, 1.25, -0.3), fov: 51 }),
    act: (t, f) => {
      f.world.cheer(t, 1);
      const sh = 0.03 * Math.sin(t * 22);
      f.world.octoGym.set(V(-0.32, 0, -0.4), t, { raise: 0.8, look: 0.8, s: 0.9 });
      f.put('p4', G(1.22 + sh, 0, -0.1), { face: 'angry', arms: 'grope', turn: -0.7, look: -0.8, phase: t * 0.7, walk: t * 2.1 }, false, 0.3);
    },
  });

  // ---- "So he builds a shoe inspired by octopus suckers."
  const build = (t: number, f: Film, tip: number) => {
    f.world.wip.visible = true;
    f.world.wip.rotation.set(tip, lerp(1.2, 0.3, remap(tip, 0.25, 0.95)) + 0.25 * Math.sin(t * 1.3), 0);
    f.put('oniw', B(-0.42, 0, -0.62), { face: 'determined', arms: 'hammer', phase: t * 2.0, turn: 0.5, look: 0.6 });
  };
  L.push({ id: 'work: he builds it (arc)', a: W(89), b: W(94), look: WORK, hand: 0.9, aperture: 0.8, cam: (t) => ({ pos: orbit(t, W(89) - 0.2, W(94) + 0.2, B(0, 0, -0.3), 4.0, -7, -15, 1.55, 1.65), tgt: B(0.02, 1.28, -0.3), fov: 51 }), act: (t, f) => build(t, f, 0.25) });
  L.push({ id: 'work: the sole (insert, arc)', a: W(94), b: W(98), look: WORK, hand: 0.5, aperture: 0.6, keepMove: true, cam: (t) => ({ pos: orbit(t, W(94) - 0.2, W(98) + 0.2, B(0.36, 0, 0.12), 1.35, -6, 12, 1.75, 1.7), tgt: B(0.36, 1.33, 0.12), fov: 50 }), act: (t, f) => build(t, f, lerp(0.25, 0.95, easeInOutSine(remap(t, W(94) - 0.3, W(95) + 0.2)))) });
  joinAt(L, 'work: he builds', W(94), 0.8);

  // ---- "And it works. A little too well."
  /** a pair of 3D shoes (i = 0..2) planted on the court under a player in socks */
  const pair = (f: Film, i: number, x: number, z: number, ry = 0) => { for (const k of [0, 1]) { const s = f.world.stuck[i * 2 + k]; const o = V(k ? 0.105 : -0.105, 0, 0).applyAxisAngle(V(0, 1, 0), Math.abs(ry) > 1 ? 0 : ry); s.visible = true; s.position.set(x + o.x * (Math.abs(ry) > 1 ? 1.7 : 1), 0, z + 0.05 + (Math.abs(ry) > 1 ? k * 0.12 : 0)); s.rotation.set(0, Math.abs(ry) > 1 ? ry : ry + (k ? 0.45 : -0.45), 0); } };
  const works = (t: number, f: Film) => {
    f.world.cheer(t, t > W(101) ? 0.2 : 1);
    pair(f, 0, 0, 0);
    const tug = t > W(101) + 0.05;
    const pull = tug ? Math.sin((t - W(101)) * 9) : 0;
    f.put('p1', G(0, tug ? 0.02 * Math.abs(pull) : 0, 0), { face: tug ? 'worried' : 'laugh', arms: tug ? 'flail' : 'up', phase: t * 0.5, barefoot: true, squash: tug ? 1 + 0.07 * Math.abs(pull) : 1 }, false, 0.16 * pull);
    f.put('p2', G(-1.0, 0, -0.8), { face: tug ? 'shock' : 'laugh', arms: tug ? 'belly' : 'up', turn: 0.5, look: 0.7 });
    f.put('p4', G(1.0, 0, -0.8), { face: tug ? 'shock' : 'smile', arms: 'hips', turn: -0.5, look: -0.7 });
  };
  L.push({ id: 'gym: it works (arc)', a: W(98), b: W(101), look: GYM, hand: 0.9, aperture: 0.6, cam: (t) => ({ pos: orbit(t, W(98) - 0.2, W(101) + 0.2, G(0, 0, -0.1), 5.3, 9, 3, 1.25, 1.15), tgt: G(0, 1.3, -0.1), fov: 51 }), act: works });
  L.push({ id: 'gym: too well (tilt down)', a: W(101), b: W(105), look: GYM, hand: 0.9, aperture: 0.6, keepMove: true, cam: (t) => ({ pos: orbit(t, W(101) - 0.2, W(105) + 0.2, G(0, 0, 0), 5.0, 3, -7, 1.1, 0.7), tgt: G(0, lerp(1.25, 1.1, easeInOutSine(remap(t, W(101), W(104)))), 0), fov: 51 }), act: works });
  joinAt(L, 'gym: it works', W(101) + 0.05, 0.7);

  // ---- "When players try to stop, the shoes stop, but the players keep going."
  const TS = W(111) - 0.02, FLY = W(113) + 0.02, SPD = 3.0;
  const run = (t: number, f: Film) => {
    f.world.cheer(t, 0.6);
    const x0 = 0;
    if (t < TS) f.put('p1', G(x0 + (t - TS) * SPD, 0, 0.1), { face: t > W(107) ? 'determined' : 'smile', arms: 'batup', phase: t * 1.3, turn: 0.7, look: 0.8, walk: ((t - TS) * SPD) / 1.15 }, false, -0.12);
    else {
      pair(f, 0, x0, 0.1, Math.PI / 2);
      if (t < FLY) f.put('p1', G(x0, 0.02, 0.1), { face: 'shock', arms: 'flail', phase: t * 0.8, turn: 0.7, look: 0.8, barefoot: true, squash: 1 + 0.1 * remap(t, TS, FLY) }, false, -0.12 - 0.62 * easeInOutSine(remap(t, TS, FLY)));
      else {
        const k = remap(t, FLY, W(117) + 0.1), q = 1 - (1 - k) * (1 - k) * 0.4 - 0.6 * (1 - k);
        f.put('p1', G(x0 + 1.2 * q, 0.02 + 0.26 * k + 0.75 * Math.sin(Math.PI * k), 0.1), { face: 'shock', arms: 'up', turn: 0.6, look: 0.8, barefoot: true, walk: k < 1 ? t * 2.4 : undefined }, false, -0.74 - 0.78 * easeInOutSine(Math.min(1, k * 1.3)));
      }
    }
    walkTo(f, 'p4', G(-4.6, 0, -1.6), G(-0.9, 0, -1.6), t, W(105) - 0.6, 1.9, { turn: 0.7, face: 'neutral' });
    f.put('coach', G(0.85, 0, -2.3), { face: t > FLY ? 'shock' : 'neutral', arms: t > FLY ? 'up' : 'cross', turn: t > FLY ? 0.6 : -0.6, look: t > FLY ? 0.8 : -0.8 });
  };
  L.push({
    id: 'gym: the shoes stop (side track)', a: W(105), b: W(118), look: GYM, hand: 0.9, aperture: 0.3, keepMove: true,
    cam: keyPath([
      { t: W(105) - 0.3, pos: G(-3.7, 1.2, 4.4), tgt: G(-3.5, 1.12, 0), fov: 51 },
      { t: W(108), pos: G(-1.7, 1.15, 4.4), tgt: G(-1.55, 1.12, 0), fov: 51 },
      { t: W(110), pos: G(0.15, 1.1, 4.5), tgt: G(0.2, 1.1, 0), fov: 51 },
      { t: W(113), pos: G(0.95, 1.1, 5.6), tgt: G(0.95, 1.1, 0), fov: 51 },
      { t: W(115), pos: G(1.4, 1.2, 6.6), tgt: G(1.4, 1.1, 0), fov: 51 },
      { t: W(118) + 0.3, pos: G(1.5, 1.3, 7.2), tgt: G(1.45, 1.1, 0), fov: 51 },
    ]), act: run,
  });
  // ---- "They're falling all over the court."
  L.push({
    id: 'gym: all over the court (crane up)', a: W(118), b: W(124), look: GYM, hand: 0.7, aperture: 0, keepMove: true,
    cam: keyPath([
      { t: W(118) - 0.3, pos: G(-0.3, 2.3, 6.0), tgt: G(-0.1, 0.8, -0.6), fov: 51 },
      { t: W(121), pos: G(0, 3.4, 6.2), tgt: G(0, 0.35, -0.7), fov: 51 },
      { t: W(124) + 0.3, pos: G(0.25, 4.2, 6.4), tgt: G(0, 0.1, -0.7), fov: 51 },
    ]),
    act: (t, f) => {
      f.world.cheer(t, 0.2);
      const fall = (who: Who, i: number, x: number, z: number, side: number, t0: number) => {
        const k = remap(t, t0, t0 + 0.42), e = k * k * (3 - 2 * k);
        if (i < 3) pair(f, i, x, z);
        const bounce = hop(t, t0 + 0.42, 0.22, 0.1);
        f.put(who, G(x + side * (0.16 * (i < 3 ? 1 : 0) + 0.3 * e), 0.27 * e + 0.25 * Math.sin(Math.PI * k) + bounce, z), { face: k > 0.98 ? 'worried' : 'shock', arms: 'up', turn: side * 0.5, barefoot: i < 3, walk: k < 1 ? t * 2 : undefined }, false, -side * (0.1 + 1.4 * e));
      };
      fall('p1', 0, -0.95, 0.95, 1, W(118) - 0.5);
      fall('p4', 1, 1.05, 0.05, -1, W(119) - 0.02);
      fall('p2', 2, -0.35, -0.85, 1, W(120));
      fall('p5', 3, 0.5, -1.75, -1, W(121) - 0.05);
      fall('p3', 4, -1.15, -2.3, -1, W(121) + 0.1);
    },
  });

  // ---- "So Onitsuka makes the suction cups shallower,"
  L.push({
    id: 'work: shallower (arc)', a: W(124), b: W(131), look: WORK, hand: 0.9, aperture: 0.5,
    cam: (t) => ({ pos: orbit(t, W(124) - 0.2, W(131) + 0.2, B(-1.4, 0, -1.1), 5.1, 9, 1, 1.5, 1.6), tgt: B(-1.38, 1.55, -1.1), fov: 51 }),
    act: (t, f) => {
      f.world.wip.visible = true; f.world.wip.rotation.set(0.3, 0, 0);
      f.world.cut.set({ d: Math.round(40 * (1 - easeInOutSine(remap(t, W(126), W(130) + 0.1)))) / 40 });
      f.put('oniw', B(-0.62, 0, -0.85), { face: t > W(130) ? 'laugh' : 'determined', arms: 'point', turn: 0.6, look: 0.8 }, true);
    },
  });

  // ---- "giving players just enough grip to stop without falling over."
  const STOP = W(137) + 0.02;
  const team = (t: number, f: Film) => {
    f.world.cheer(t, 1);
    if (t < STOP) f.put('p3', G(0.1 + (t - STOP) * 2.5, 0, 0.1), { face: 'determined', arms: 'batup', phase: t * 1.3, turn: 0.7, look: 0.8, walk: ((t - STOP) * 2.5) / 1.1 }, false, -0.1);
    else {
      const w = t - STOP;
      f.put('p3', G(0.1 + 0.12 * (1 - Math.exp(-w * 9)), hop(t, W(139), 0.35, 0.12), 0.1), { face: t > W(138) ? 'laugh' : 'determined', arms: t > W(138) ? 'up' : 'shrug', armsFrom: t > W(138) ? 'shrug' : 'batup', armsK: t > W(138) ? ease(t, W(138), 0.2) : ease(t, STOP, 0.15), turn: 0.3 }, false, -0.34 * Math.exp(-w * 5) * Math.cos(w * 11));
    }
    f.put('oni', G(1.2, 0, -1.1), { face: t > W(138) ? 'laugh' : 'smile', arms: t > W(138) ? 'up' : 'belly', turn: -0.5, look: -0.7 });
    // the winners' corner
    const P = COURT.podium, on = t > W(143);
    const j = (k: number) => (on ? 0.09 * Math.abs(Math.sin(t * 6 + k)) : 0);
    f.put('p1', G(P - 0.52, 0.24 + j(0), -1.4), { face: 'laugh', arms: 'up', turn: 0.2 });
    f.put('p2', G(P + 0.52, 0.24 + j(1.2), -1.4), { face: 'laugh', arms: 'up', turn: -0.2 });
    f.put('coach', G(P + 1.1, 0, -1.0), { face: 'laugh', arms: 'up', turn: -0.4 });
    f.put('p4', G(P - 1.1, 0, -1.0), { face: 'smile', arms: 'belly', turn: 0.4 });
    f.world.confetti(on ? t : null);
  };
  L.push({
    id: 'gym: just enough grip (side track)', a: W(131), b: W(141), look: GYM, hand: 0.9, aperture: 0.4, keepMove: true,
    cam: keyPath([
      { t: W(131) - 0.3, pos: G(-3.7, 1.25, 4.4), tgt: G(-3.55, 1.25, 0), fov: 51 },
      { t: W(134), pos: G(-1.2, 1.25, 4.4), tgt: G(-1.1, 1.25, 0), fov: 51 },
      { t: W(137), pos: G(0.3, 1.25, 4.4), tgt: G(0.36, 1.25, 0), fov: 51 },
      { t: W(141) + 0.4, pos: G(0.7, 1.3, 4.5), tgt: G(0.55, 1.27, 0), fov: 51 },
    ]), act: team,
  });
  // ---- "Soon, a high school team wins a championship wearing his shoes."
  L.push({
    id: 'gym: champions (pull back)', a: W(141), b: W(152), look: GYM, hand: 0.9, aperture: 0, keepMove: true,
    cam: keyPath([
      { t: W(141) - 0.4, pos: G(3.4, 1.35, 3.2), tgt: G(4.3, 1.5, -1.2), fov: 51 },
      { t: W(145), pos: G(4.4, 1.4, 4.7), tgt: G(COURT.podium, 1.6, -1.2), fov: 51 },
      { t: W(152) + 0.3, pos: G(5.0, 1.5, 5.4), tgt: G(COURT.podium, 1.62, -1.2), fov: 51 },
    ]), act: team,
  });
  joinAt(L, 'gym: just enough', W(141) + 0.2, 1.0);

  // ---- "That little shoe company would eventually become ASICS."
  L.push({
    id: 'hq: the little shop, the tower (crane up)', a: W(152), b: W(160), look: HQ, hand: 0.6, aperture: 0, keepMove: true,
    cam: keyPath([
      { t: W(152) - 0.3, pos: H(0.5, 1.6, 3.2), tgt: H(0.1, 1.75, -2.4), fov: 51 },
      { t: W(155), pos: H(0.4, 2.2, 4.8), tgt: H(0.05, 2.5, -3), fov: 51 },
      { t: W(158), pos: H(0.1, 5.2, 10.2), tgt: H(0, 7.6, -7), fov: 51 },
      { t: W(159) + 0.15, pos: H(-0.2, 6.4, 12.4), tgt: H(0, 9.1, -8), fov: 51 },
      { t: W(160) + 0.3, pos: H(-0.7, 6.7, 12.9), tgt: H(0, 9.2, -8), fov: 51 },
    ]),
    act: (t, f) => {
      f.put('oni', H(-0.4, 0, -0.75), { face: 'smile', arms: 'hips', turn: 0.2 });
      f.put('c5', H(2.2, 0, 0.2), { face: 'smile', arms: 'belly', turn: -0.5 });
      void t;
    },
  });
  // ---- "And its original brand, Onitsuka Tiger, is now one of Japan's most recognizable sneaker brands."
  L.push({ id: 'ginza: the brand tonight (side track)', a: W(160), b: W(166), look: GINZA, hand: 0.9, aperture: 0.3, cam: glide(W(160) - 0.2, W(166) + 0.2, Z(-0.5, 1.5, 5.0), Z(0.2, 1.55, 5.0), Z(-0.1, 2.0, -2.6), Z(0.05, 2.0, -2.6), 51), act: (t, f) => street(t, f, W(160) + 0.3) });
  L.push({
    id: 'ginza: the whole front (crane up, back)', a: W(166), b: W(175), look: GINZA, hand: 0.7, aperture: 0, keepMove: true,
    cam: keyPath([
      { t: W(166) - 0.4, pos: Z(0.2, 1.6, 5.0), tgt: Z(0.05, 2.0, -2.6), fov: 51 },
      { t: W(170), pos: Z(0.2, 2.2, 6.3), tgt: Z(0, 2.7, -4.4), fov: 51 },
      { t: W(175) + 0.3, pos: Z(-0.5, 2.7, 7.0), tgt: Z(0, 3.1, -4.4), fov: 51 },
    ]), act: (t, f) => street(t, f, W(160) + 0.3),
  });
  joinAt(L, 'ginza: the brand', W(166), 0.8);

  // ---- "All because one guy looked at his dinner and thought,"
  L.push({
    id: 'dinner: one guy (arc)', a: W(175), b: W(185), look: DINNER, hand: 0.9, aperture: 0.6,
    cam: (t) => ({ pos: orbit(t, W(175) - 0.2, W(185) + 0.2, D2(0.0, 0, -0.5), 4.0, 16, 4, 1.7, 1.5), tgt: D2(-0.02, 0.86, -0.5), fov: 51 }),
    act: (t, f) => {
      const th = t > W(183);
      f.put('oni', D2(0.28, SEAT, -0.98), { face: th ? 'smug' : 'neutral', arms: 'raise', turn: th ? -0.35 : 0.1, look: th ? -0.8 : 0.2, tilt: 0.06 }, true);
      f.put('mom', D2(-0.72, SEAT + 0.04, -1.0), { face: 'smile', arms: 'belly', turn: 0.5, look: 0.9 });
      morsel(f, t, V(0.50, 1.38, -0.88), 0.9);
    },
  });
  // ---- "I'd wear that." (lands exactly on frame 0's picture)
  L.push({ id: "shop: I'd wear that (arc into frame 0)", a: W(185), b: DURATION + 0.1, look: SHOP, hand: 0, aperture: 0.6, keepMove: true, cam: (t) => octoCam(t, W(185) - 0.2, DURATION, -14, -4), act: octo });
  return L;
}

/** A viewer's note: "why is there a weird zoom in on every single shot?" No snap zooms, no push-ins, no lens zooms.
 *  Every shot keeps its distance to what it frames (pull-backs and cranes that move away are kept), its lens never
 *  narrows, and a shot that would otherwise just push in becomes a slow arc round its subject instead. */
let arcSide = 1;
function steady(sh: Shot): Shot {
  if (sh.steady || sh.keepMove) return sh;
  const raw = sh.cam;
  const c0 = raw(sh.a);
  const c1 = raw(sh.b);
  // the new heads are bigger: a mid shot stays at least 2.6 m back (inserts of props stay close)
  const dRaw = c0.pos.distanceTo(c0.tgt);
  const d0 = dRaw > 1.0 && dRaw < 2.6 ? 2.6 : dRaw;
  const lift = dRaw > 1.0 && dRaw < 2.6 ? 0.08 : 0;
  const f0 = c0.fov ?? 50;
  const dir0 = c0.pos.clone().sub(c0.tgt).normalize();
  const dir1 = c1.pos.clone().sub(c1.tgt).normalize();
  const turns = dir0.angleTo(dir1) > (5 * Math.PI) / 180;
  const side = (arcSide = -arcSide);
  const a = sh.a;
  const b = sh.b;
  sh.cam = (t: number): Cam => {
    const c = raw(t);
    if (lift) c.tgt = c.tgt.clone().add(V(0, lift, 0));
    const off = c.pos.clone().sub(c.tgt);
    const d = off.length();
    if (d < d0) off.setLength(d0);
    if (!turns) off.applyAxisAngle(V(0, 1, 0), side * ((7 * Math.PI) / 180) * easeInOutSine(remap(t, a - 0.2, b + 0.3)));
    return { pos: c.tgt.clone().add(off), tgt: c.tgt, fov: Math.max(c.fov ?? f0, f0), roll: c.roll };
  };
  sh.steady = true;
  return sh;
}
function shotsFor(): Shot[] {
  const L = film();
  for (let i = 0; i < L.length; i++) L[i].dissolve = i > 0 && L[i].look.place !== L[i - 1].look.place;
  for (const sh of L) steady(sh);
  return L;
}

function blendObj(a: object, b2: object, k: number): object {
  const A = a as Record<string, unknown>;
  const B = b2 as Record<string, unknown>;
  const o: Record<string, unknown> = { ...(k < 0.5 ? A : B) };
  for (const key of Object.keys(B)) {
    const x = A[key];
    const y = B[key];
    if (typeof x === 'number' && typeof y === 'number') o[key] = lerp(x, y, k);
    else if (Array.isArray(x) && Array.isArray(y) && key !== 'shadow') o[key] = y.map((v: number, i: number) => lerp(x[i] as number, v, k));
    else if (typeof x === 'string' && typeof y === 'string' && /^#[0-9a-f]{6}$/i.test(x) && /^#[0-9a-f]{6}$/i.test(y)) o[key] = '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
    else if (x instanceof THREE.Vector3 && y instanceof THREE.Vector3) o[key] = x.clone().lerp(y, k).normalize();
    else if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !(x instanceof THREE.Vector3)) o[key] = blendObj(x, y, k);
  }
  return o;
}

// ================================================================ the film
export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: OctWorld;
  sky = new Sky();
  cast: Record<Who, Actor>;
  /** a fixed pool: only the current place's lamps use it, so the shaders never recompile */
  private pool: THREE.PointLight[] = [];
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot[];
  t = 0;
  private placed = new Set<Who>();
  private redraw = true;
  private curT = 0;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];
  private motes: { place: Place; m: Motes }[] = [];

  static async create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.shots = shotsFor();
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(4096, 4096);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 160;
    this.world = buildWorld(s);
    for (let i = 0; i < 9; i++) {
      const l = new THREE.PointLight('#ffffff', 0, 0, 2);
      this.pool.push(l);
      s.add(l);
    }
    for (const place of PLACES) {
      if (OUTSIDE.includes(place)) continue;
      const x1 = 2.8;
      const m = new Motes(1200, 9 + this.motes.length, O(place, -2.8, 0.3, -2.4), O(place, x1, 3.3, 2.6));
      s.add(m.points);
      this.motes.push({ place, m });
    }
    this.cast = {} as Record<Who, Actor>;
    for (const [who, spec] of Object.entries(CAST) as [Who, CastSpec][]) {
      const a = new Actor(spec);
      this.cast[who] = a;
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  /** roll: the whole figure tipped about the feet, radians (+ falls to the left of the frame) */
  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false, roll = 0) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    if (roll) a.mesh.rotateZ(roll);
    if (this.redraw) a.draw(this.alive(who, pose));
    this.placed.add(who);
  }

  hideWho(who: Who) { this.cast[who].hide(); }
  /** every moving prop starts each shot hidden or at rest; the shot's act turns on what it needs */
  private rest() {
    const w = this.world;
    for (const o of [w.octoShop.g, w.octoGym.g, w.proto, w.sandal, w.bite.g, w.idea, ...w.stuck]) o.visible = false;
    w.wip.visible = true;
    w.ball.position.set(-1.35, 0.125, 0.7);
    w.confetti(null);
    w.cut.set({ d: 1 });
  }

  private alive(who: Who, pose: Pose): Pose {
    const T2 = this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.05 * Math.sin(T2 * 1.6 + ph) + 0.02 * Math.sin(T2 * 3.3 + 2 * ph),
      lean: (pose.lean ?? 0) + 0.02 * Math.sin(T2 * 1.05 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.5 * Math.sin(T2 * 2.3 + ph),
      blink: pose.blink || (!closed && (T2 + ph * 0.61) % 3.2 < 0.09),
    };
  }

  private shotsAt(t: number): [Shot, number][] {
    const out: [Shot, number][] = [];
    const S2 = this.shots;
    for (let i = 0; i < S2.length; i++) {
      const s = S2[i];
      const inD = s.dissolve && i > 0 ? D / 2 : 0;
      const outD = S2[i + 1]?.dissolve ? D / 2 : 0;
      if (t < s.a - inD || t >= s.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.a + inD) w = remap(t, s.a - inD, s.a + inD);
      if (outD > 0 && t > s.b - outD) w = Math.min(w, 1 - remap(t, s.b - outD, s.b + outD));
      if (w > 0.001) out.push([s, w]);
    }
    if (!out.length) out.push([S2[t < S2[0].a ? 0 : S2.length - 1], 1]);
    return out;
  }

  private setLook(look: Look, cam: Cam) {
    const s = this.scene;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    s.environment = this.env[look.envKind];
    s.environmentIntensity = look.env;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    const [cx, cz, half] = look.shadow;
    this.key.target.position.set(cx, 0, cz);
    this.key.position.set(cx, 0, cz).addScaledVector(look.keyDir, 70);
    const sc = this.key.shadow.camera;
    if (sc.right !== half) {
      sc.left = sc.bottom = -half;
      sc.right = sc.top = half;
      sc.updateProjectionMatrix();
    }
    this.fog.color.set(look.fog);
    this.fog.density = look.fogDensity;
    const u = this.sky.mat.uniforms;
    const k = look.sky;
    u.uTop.value.set(k.top);
    u.uHorizon.value.set(k.horizon);
    u.uBottom.value.set(k.bottom);
    u.uCloudCol.value.set(k.cloudCol);
    [u.uClouds.value, u.uStars.value, u.uMoon.value, u.uBands.value, u.uRanges.value] = [k.clouds, k.stars, k.moon, k.bands, 0];
    this.sky.mesh.position.copy(cam.pos);
    const w = this.world;
    const on = w.lights.filter((l) => l.place === look.place);
    if (on.length > this.pool.length) throw new Error(`oct: ${look.place} has ${on.length} lamps, the pool has ${this.pool.length}`);
    this.pool.forEach((p, i) => {
      const l = on[i];
      p.intensity = l ? l.base * look.lamp : 0;
      if (!l) return;
      p.color.set(l.color);
      p.position.copy(l.pos);
      p.distance = l.dist;
    });
    for (const p of PLACES) w.groups[p].visible = p === look.place;
    for (const g of w.glows) if ('emissiveIntensity' in g.mat) (g.mat as THREE.MeshStandardMaterial).emissiveIntensity = g.base * (g.place === look.place ? Math.max(0.3, look.lamp) : 1);
    for (const sm of w.shafts) {
      const on = sm.place === look.place && look.shafts > 0;
      sm.mat.uniforms.uI.value = on ? look.shafts : 0;
      (sm.mat.uniforms.uCol.value as THREE.Color).set(look.shaftCol);
      sm.mat.uniforms.uTime.value = this.curT;
      for (const m of sm.meshes) m.visible = on;
    }
    for (const { place, m } of this.motes) {
      m.points.visible = place === look.place && look.motes > 0;
      m.mat.uniforms.uI.value = look.motes;
      m.mat.uniforms.uScale.value = this.core.H * 0.9;
      m.mat.uniforms.uTime.value = this.curT;
    }
    this.sky.mat.uniforms.uMoonDir.value.copy(look.moonSky);
    for (const wi of w.windows) {
      if (wi.place !== look.place) continue;
      wi.mat.map = look.morning > 0.5 ? wi.day : wi.night;
      wi.mat.color.setScalar(lerp(1.3, 1.0, look.morning));
    }
    for (const a of Object.values(this.cast)) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0, 0, 0);
    }
  }

  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov ?? 50;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    if (c.roll) q.rotateZ(c.roll);
    q.updateMatrixWorld();
  }

  private shutterPx(shot: Shot, t0: number, t1: number) {
    const { W: w, H } = this.core;
    const [a, b2] = this.probeCams;
    for (const [q, tt] of [[a, t0], [b2, t1]] as [THREE.PerspectiveCamera, number][]) {
      q.aspect = w / H;
      this.aim(q, handheld(shot.cam(tt), tt, shot.hand ?? 1));
    }
    let px = 0;
    for (const nx of [-0.8, 0, 0.8])
      for (const ny of [-0.8, 0, 0.8])
        for (const d of [2.5, 5, 15]) {
          const v = V(nx, ny, 0.5).unproject(a).sub(a.position).normalize().multiplyScalar(d).add(a.position);
          const p0 = v.clone().project(a);
          const p1 = v.clone().project(b2);
          if (Math.abs(p1.z) <= 1) px = Math.max(px, Math.hypot(((p1.x - p0.x) * w) / 2, ((p1.y - p0.y) * H) / 2));
        }
    return px;
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    const bl = this.blendAt(shot, t);
    const p: Shot = { ...(shot.part ? shot.part(t) : shot), look: bl.look, aperture: bl.aperture };
    const cam = handheld(shot.cam(t), t, p.hand ?? 1);
    this.aim(this.core.camera, cam);
    this.placed.clear();
    this.rest();
    this.curT = t;
    this.t = t;
    p.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    this.sky.mat.uniforms.uTime.value = t;
    this.setLook(p.look, cam);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(p.look.clear),
      ink: p.look.ink,
      inkFar: 60,
      bloom: p.look.bloom,
      bloomThreshold: p.look.bloomThreshold,
      focus: p.focus ? p.focus(t) : cam.pos.distanceTo(cam.tgt),
      aperture: p.aperture ?? 0,
    });
  }

  private blendAt(s0: Shot, t: number): { look: Look; aperture: number } {
    const m = s0.mix ? s0.mix(t) : null;
    if (!m) {
      const x = s0.part ? s0.part(t) : s0;
      return { look: x.look, aperture: x.aperture ?? 0 };
    }
    const a = this.blendAt(m.A, t);
    const b2 = this.blendAt(m.B, t);
    return { look: blendObj(a.look, b2.look, m.k) as Look, aperture: lerp(a.aperture, b2.aperture, m.k) };
  }

  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      let n = quality > 0 ? shot.blur ?? 2 : 1;
      const fast = shot.shutter === undefined && quality > 0 ? smoothstep(25, 70, this.shutterPx(shot, t - 0.5 / fps, t + 0.5 / fps)) : 0;
      const shutter = Math.min(shot.shutterMax ?? 1, shot.shutter ?? lerp(0.15, 0.3, fast)) / fps;
      if (n > 1) n = Math.max(n, Math.min(24, Math.ceil(this.shutterPx(shot, t - shutter / 2, t + shutter / 2) / 5)));
      for (let s = 0; s < n; s++) {
        this.redraw = s === 0;
        this.renderShot(shot, n > 1 ? t + ((s + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
      }
    });
    this.core.setLayer(0);
    const gradeOf = (s0: Shot): Grade => {
      const m = s0.mix ? s0.mix(t) : null;
      if (m) return blendObj(gradeOf(m.A), gradeOf(m.B), m.k) as Grade;
      const s = s0.part ? s0.part(t) : s0;
      const g: Grade = { ...DEFAULT_GRADE, ...s.look.grade, ...(s.grade ? s.grade(t) : {}) };
      for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (TRIM[k] ?? 1);
      return g;
    };
    if (two) {
      const [[s0, w0], [s1, w1]] = shots;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(gradeOf(shots[0][0]));
  }

  dispose() {
    this.core.dispose();
  }
}

