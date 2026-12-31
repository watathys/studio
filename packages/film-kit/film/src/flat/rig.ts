// Acting for drawn people: where the joints are in a pose, whatever the style. It draws nothing. A style gives its own
// proportions (`Build`) and draws its own body, face, hair, hands and clothes round the joints, so no two styles share a figure.
import { clamp01, lerp } from '../core/util';
import { add, joint, mixP, mul, turn, type P } from './pen';

/** Proportions, as parts of the body's height (1). Feet are at y = 0, up is minus. */
export interface Build {
  hip: number; // height of the hips
  chest: number; // height of the shoulders
  neck: number; // height of the head's base
  shoulder: number; // half the width between the shoulders
  pelvis: number; // half the width between the hips
  arm: readonly [number, number];
  leg: readonly [number, number];
}

export interface Pose {
  /** the feet's middle, and the height of the body in pixels */
  x: number;
  y: number;
  h: number;
  /** -1 faces left, 1 faces right */
  face?: number;
  /** radians: the trunk forward (towards `face`), and the head on it */
  lean?: number;
  nod?: number;
  /** 0 to 1: how far the hips are down */
  crouch?: number;
  /** hands, as parts of the height from the shoulder's height at the body's middle: [out towards `face`, up]; front and back hand */
  front?: P;
  back?: P;
  /** hands at a place in the picture instead (they win) */
  frontAt?: P;
  backAt?: P;
  /** feet, as parts of the height from the middle: [out towards `face`, up] */
  footF?: P;
  footB?: P;
  /** which way elbows go: 1 down and back, -1 up and out */
  elbow?: number;
  /** squash (above 1 is wide and low) */
  squash?: number;
}

export interface Joints {
  hip: P; hipF: P; hipB: P; chest: P; neck: P; shF: P; shB: P;
  elF: P; elB: P; haF: P; haB: P; knF: P; knB: P; ftF: P; ftB: P;
  /** the angle of the head (radians, 0 upright), which way the person faces, and pixels per body height */
  head: number; side: number; h: number;
}

export function pose(b: Build, p: Pose): Joints {
  const f = p.face ?? 1, h = p.h, q = p.squash ?? 1, sy = 1 / q, down = (p.crouch ?? 0) * b.hip * 0.55, lean = (p.lean ?? 0) * f;
  const at = (x: number, up: number): P => [p.x + x * h * q, p.y - up * h * sy];
  const hip = at(0, b.hip - down), up = (v: number): P => turn([0, -(v - b.hip) * h * sy], lean);
  const chest = add(hip, up(b.chest)), neck = add(hip, up(b.neck));
  const across = (half: number, s: number): P => turn([half * h * f * s * q, 0], lean);
  const shF = add(chest, across(b.shoulder, 1)), shB = add(chest, across(b.shoulder, -1));
  const hipF = add(hip, [b.pelvis * h * f, 0]), hipB = add(hip, [-b.pelvis * h * f, 0]);
  const hand = (v: P | undefined, fixed: P | undefined, rest: P): P => fixed ?? add(chest, turn([(v ?? rest)[0] * h * f, -(v ?? rest)[1] * h], lean * 0.6));
  const e = p.elbow ?? 1, [ua, fa] = [b.arm[0] * h, b.arm[1] * h], [th, sh] = [b.leg[0] * h, b.leg[1] * h];
  const reach = b.arm[0] + b.arm[1];
  const aF = joint(shF, hand(p.front, p.frontAt, [b.shoulder + 0.03, -reach * 0.93]), ua, fa, f * e), aB = joint(shB, hand(p.back, p.backAt, [-b.shoulder - 0.03, -reach * 0.93]), ua, fa, f * e);
  const foot = (v: P | undefined, rest: P): P => at((v ?? rest)[0] * f, (v ?? rest)[1]);
  const lF = joint(hipF, foot(p.footF, [b.pelvis * 1.25, 0]), th, sh, -f), lB = joint(hipB, foot(p.footB, [-b.pelvis * 1.25, 0]), th, sh, -f);
  return { hip, hipF, hipB, chest, neck, shF, shB, elF: aF.mid, elB: aB.mid, haF: aF.end, haB: aB.end, knF: lF.mid, knB: lB.mid, ftF: lF.end, ftB: lB.end, head: lean * 0.55 + (p.nod ?? 0) * f, side: f, h };
}

/** Feet, hands and bounce of a walk. `phase` 0 to 1 is two steps; move the body `stride * 2` heights in that time. */
export function walk(phase: number, o: { stride?: number; lift?: number; swing?: number; arm?: number } = {}): Pick<Pose, 'footF' | 'footB' | 'front' | 'back' | 'crouch'> {
  const { stride = 0.2, lift = 0.07, swing = 0.16, arm = 0.36 } = o;
  const foot = (u: number): P => { const v = ((u % 1) + 1) % 1; return v < 0.5 ? [lerp(stride, -stride, v * 2), 0] : [lerp(-stride, stride, smooth((v - 0.5) * 2)), Math.sin((v - 0.5) * TAU) * lift]; };
  const w = Math.cos(phase * TAU) * swing;
  return { footF: foot(phase), footB: foot(phase + 0.5), front: [-w, -arm + Math.abs(w) * 0.25], back: [w, -arm + Math.abs(w) * 0.25], crouch: 0.05 + 0.05 * Math.cos(phase * TAU * 2) };
}
const TAU = Math.PI * 2;
const smooth = (k: number) => k * k * (3 - 2 * k);

/** From one pose to another. Give `k` an ease with a little overshoot for a snap, a sine for a gentle move. */
export function between(a: Pose, b: Pose, k: number): Pose {
  const n = (x: number | undefined, y: number | undefined, rest: number) => lerp(x ?? rest, y ?? rest, k);
  const p2 = (x: P | undefined, y: P | undefined): P | undefined => (x && y ? mixP(x, y, k) : clamp01(k) < 0.5 ? x : y);
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), h: lerp(a.h, b.h, k), face: k < 0.5 ? a.face : b.face, lean: n(a.lean, b.lean, 0), nod: n(a.nod, b.nod, 0), crouch: n(a.crouch, b.crouch, 0),
    front: p2(a.front, b.front), back: p2(a.back, b.back), frontAt: p2(a.frontAt, b.frontAt), backAt: p2(a.backAt, b.backAt), footF: p2(a.footF, b.footF), footB: p2(a.footB, b.footB), elbow: k < 0.5 ? a.elbow : b.elbow, squash: n(a.squash, b.squash, 1) };
}
/** Hands of common gestures: spread into a Pose. */
export const GESTURE = {
  hips: { front: [0.13, -0.17] as P, back: [-0.13, -0.17] as P, elbow: 1 },
  cheer: { front: [0.24, 0.3] as P, back: [-0.24, 0.3] as P, elbow: -1 },
  shrug: { front: [0.27, -0.08] as P, back: [-0.27, -0.08] as P, elbow: 1 },
  point: { front: [0.36, 0.02] as P, back: [-0.12, -0.3] as P, elbow: 1 },
  offer: { front: [0.3, -0.1] as P, back: [0.16, -0.14] as P, elbow: 1 },
  chin: { front: [0.07, 0.07] as P, back: [0.02, -0.16] as P, elbow: 1 },
  fall: { front: [0.3, 0.16] as P, back: [-0.3, 0.2] as P, elbow: -1 },
  still: {},
} as const;
export const lift = (v: P, k: number): P => mul(v, k);
