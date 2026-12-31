// The people: a round head, one line for the body, four for the limbs. Everything they feel is in the pose, two dots and a mouth.
import { clamp01 } from '../core/util';
import { ellipse, polar, turn, type C2, type P } from '../flat/pen';
import { pose, type Build, type Joints, type Pose } from '../flat/rig';
import { INK, pen, blot, PAPER } from './pen';

export const STICK: Build = { hip: 0.43, chest: 0.7, neck: 0.75, shoulder: 0, pelvis: 0.012, arm: [0.185, 0.185], leg: [0.225, 0.225] };
const HEAD = 0.118;

export type Mood = 'plain' | 'happy' | 'oh' | 'worried' | 'sad' | 'cross' | 'asleep';
export interface Stick {
  mood?: Mood;
  /** where the eyes look: [-1..1, -1..1] */
  look?: P;
  /** 0 to 1: how much of the person is drawn yet */
  k?: number;
  seed?: number;
  w?: number;
  hair?: 'none' | 'tuft' | 'bun' | 'long' | 'curls' | 'cap';
  skirt?: boolean;
}

const order = (k: number, i: number, n: number) => clamp01(k * n - i);

export function stick(c: C2, p: Pose, o: Stick = {}): Joints {
  const j = pose(STICK, p), { k = 1, seed = 5, w = Math.max(7, p.h * 0.021), mood = 'plain', look = [0.3, 0] } = o, r = HEAD * p.h, q = p.squash ?? 1;
  const head: P = [j.neck[0] + Math.sin(j.head) * r, j.neck[1] - Math.cos(j.head) * r];
  const bow: P = [(j.neck[0] + j.hip[0]) / 2 - (p.lean ?? 0) * j.side * p.h * 0.04, (j.neck[1] + j.hip[1]) / 2];
  const line = (i: number, pts: P[], round = true) => pen(c, pts, { w, seed: seed + i, k: order(k, i, 6), round });
  const foot = (a: P): P => [a[0] + j.side * p.h * 0.055, a[1] + 2];
  line(0, [j.haF, j.elF, j.chest]);
  line(1, [j.chest, j.elB, j.haB]);
  line(3, [j.neck, bow, j.hip]);
  line(4, [j.hip, j.knF, j.ftF, foot(j.ftF)]);
  line(5, [j.hip, j.knB, j.ftB, foot(j.ftB)]);
  if (o.skirt && k > 0.7) blot(c, [[j.hip[0], j.hip[1] - p.h * 0.16], [j.hip[0] + p.h * 0.11, j.hip[1] + p.h * 0.1], [j.hip[0] - p.h * 0.11, j.hip[1] + p.h * 0.1]], INK, { seed });
  const hk = order(k, 2, 6);
  if (hk > 0) {
    if (hk >= 1) blot(c, ellipse(head[0], head[1], r * 0.96 * q, (r * 0.96) / q), PAPER, { seed, wild: 1 });
    pen(c, ellipse(head[0], head[1], r * q, r / q, 0, 30, -Math.PI / 2 + 0.25, Math.PI * 1.5 + 0.4), { w, seed: seed + 9, k: hk, wild: 3.5 });
  }
  if (k > 0.55) face(c, head, r, j, mood, look, seed, w);
  if (k > 0.8) hair(c, head, r, j, o.hair ?? 'none', seed, w);
  return j;
}

function face(c: C2, head: P, r: number, j: Joints, mood: Mood, look: P, seed: number, w: number): void {
  const at = (x: number, y: number): P => { const q = turn([x * r, y * r], j.head); return [head[0] + q[0], head[1] + q[1]]; };
  const lx = look[0] * 0.34, ly = look[1] * 0.3, e = w * 0.62;
  const dot = (x: number, y: number, s = 1) => blot(c, ellipse(at(x, y)[0], at(x, y)[1], e * s, e * 1.5 * s), INK, { seed, wild: 0.6 });
  const ln = (pts: P[], i: number) => pen(c, pts.map((q) => at(q[0], q[1])), { w: w * 0.7, seed: seed + 20 + i, wild: 1, round: true });
  if (mood === 'asleep') { ln([[lx - 0.45, ly], [lx - 0.3, ly + 0.1], [lx - 0.15, ly]], 0); ln([[lx + 0.15, ly], [lx + 0.3, ly + 0.1], [lx + 0.45, ly]], 1); }
  else { dot(lx - 0.27, ly - 0.08, mood === 'oh' ? 1.35 : 1); dot(lx + 0.27, ly - 0.08, mood === 'oh' ? 1.35 : 1); }
  if (mood === 'worried' || mood === 'sad') { ln([[lx - 0.5, ly - 0.32], [lx - 0.2, ly - 0.46]], 2); ln([[lx + 0.2, ly - 0.46], [lx + 0.5, ly - 0.32]], 3); }
  if (mood === 'cross') { ln([[lx - 0.5, ly - 0.46], [lx - 0.16, ly - 0.3]], 2); ln([[lx + 0.16, ly - 0.3], [lx + 0.5, ly - 0.46]], 3); }
  if (mood === 'oh') pen(c, ellipse(at(lx, ly + 0.42)[0], at(lx, ly + 0.42)[1], r * 0.15, r * 0.2), { w: w * 0.7, seed, wild: 1 });
  else if (mood === 'happy') ln([[lx - 0.34, ly + 0.28], [lx, ly + 0.54], [lx + 0.34, ly + 0.28]], 4);
  else if (mood === 'sad' || mood === 'worried') ln([[lx - 0.26, ly + 0.5], [lx, ly + 0.36], [lx + 0.26, ly + 0.5]], 4);
  else ln([[lx - 0.2, ly + 0.4], [lx + 0.2, ly + 0.4]], 4);
}

function hair(c: C2, head: P, r: number, j: Joints, kind: NonNullable<Stick['hair']>, seed: number, w: number): void {
  const at = (a: number, d: number): P => polar(head, a + j.head - Math.PI / 2, d * r), s = j.side;
  const ln = (pts: P[], i: number) => pen(c, pts, { w: w * 0.8, seed: seed + 40 + i, wild: 2, round: true });
  if (kind === 'tuft') { ln([at(0, 1), at(-0.12 * s, 1.35), at(-0.34 * s, 1.45)], 0); ln([at(0.15 * s, 1), at(0.12 * s, 1.35), at(0, 1.6)], 1); }
  if (kind === 'bun') ln(ellipse(at(-0.3 * s, 1.35)[0], at(-0.3 * s, 1.35)[1], r * 0.36), 0);
  if (kind === 'long') for (let i = 0; i < 4; i++) ln([at((-0.2 - i * 0.28) * s, 1), at((-0.7 - i * 0.3) * s, 1.4), at((-1.7 - i * 0.12) * s, 1.5 - i * 0.05)], i);
  if (kind === 'curls') for (let i = 0; i < 6; i++) ln(ellipse(at(-1.1 + i * 0.44, 1.12)[0], at(-1.1 + i * 0.44, 1.12)[1], r * 0.24), i);
  if (kind === 'cap') { ln([at(-1.1, 1), at(-0.7, 1.4), at(0.4 * s, 1.45), at(1.1, 1)], 0); ln([at(1.05 * s, 1), at(1.35 * s, 1.6)], 1); }
}
