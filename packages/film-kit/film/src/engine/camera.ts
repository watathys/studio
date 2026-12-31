// Shots and cameras: what a shot is, the moves, joining two shots into one take, and the rule against zooming.
import * as THREE from 'three';
import type { Grade } from './core';
import type { Look } from './light';
import { easeInOutCubic, easeInOutSine, lerp, noise1, remap, smoothstep } from './util';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }

/** F: the film's own Film type (its cast and its world) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface Shot<F = any> {
  id: string;
  a: number;
  b: number;
  /** fade in over 9 frames: only when time passes or the mood turns. Left out: a hard cut */
  dissolve?: boolean | number;
  look: Look;
  cam: (t: number) => Cam;
  act?: (t: number, f: F) => void;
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
export function joinAt(L: Shot[], id: string, at: number, blend = 0.9, lift = 0) {
  const i = L.findIndex((x) => x.id.startsWith(id));
  if (i < 0 || i + 1 >= L.length) throw new Error(`no shot "${id}" with a shot after it`);
  const j = join(steady(L[i]), steady(L[i + 1]), at, blend, lift);
  j.steady = true;
  L.splice(i, 2, j);
}

// ---------------------------------------------------------------- camera helpers
export function move(t: number, a: number, b2: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeInOutSine) {
  return p0.clone().lerp(p1, ease(remap(t, a, b2)));
}
export function handheld(c: Cam, t: number, k = 1) {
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
/** points a camera */
export function aim(q: THREE.PerspectiveCamera, c: Cam) {
  q.fov = c.fov ?? 50;
  q.updateProjectionMatrix();
  q.position.copy(c.pos);
  q.up.set(0, 1, 0);
  q.lookAt(c.tgt);
  if (c.roll) q.rotateZ(c.roll);
  q.updateMatrixWorld();
}
type Key = { t: number; pos: THREE.Vector3; tgt: THREE.Vector3; fov: number };
/** one continuous camera through keyframes, on a monotone timing (no surges at the keys) */
export function keyPath(keys: Key[]) {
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
export function orbit(t: number, a: number, b2: number, c: THREE.Vector3, r: number, ang0: number, ang1: number, h0: number, h1: number) {
  const k = easeInOutSine(remap(t, a, b2));
  const ang = (lerp(ang0, ang1, k) * Math.PI) / 180;
  return V(c.x + Math.sin(ang) * r, lerp(h0, h1, k), c.z + Math.cos(ang) * r);
}
/** a straight move from p0 to p1 (and target t0 to t1) between a and b, eased gently at both ends */
export function glide(a: number, b2: number, p0: THREE.Vector3, p1: THREE.Vector3, t0: THREE.Vector3, t1: THREE.Vector3, f0: number, f1 = f0) {
  return (t: number): Cam => {
    const k = easeInOutSine(remap(t, a, b2));
    return { pos: p0.clone().lerp(p1, k), tgt: t0.clone().lerp(t1, k), fov: lerp(f0, f1, k) };
  };
}
/** 0 to 1 over d seconds, starting at time a */
export const ease = (t: number, a: number, d = 0.3) => smoothstep(a, a + d, t);
/** a little hop: height in metres */
export const hop = (t: number, a: number, d = 0.4, h = 0.16) => (t > a && t < a + d ? h * Math.sin((Math.PI * (t - a)) / d) : 0);

/** A viewer's note: "why is there a weird zoom in on every single shot?" No snap zooms, no push-ins, no lens zooms.
 *  Every shot keeps its distance to what it frames (pull-backs and cranes that move away are kept), its lens never
 *  narrows, and a shot that would otherwise just push in becomes a slow arc round its subject instead. */
let arcSide = 1;
export function steady(sh: Shot): Shot {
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
