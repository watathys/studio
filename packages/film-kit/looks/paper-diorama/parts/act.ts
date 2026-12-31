// The acting: calm, like a puppet moved by a patient hand. A person has cues: at a second they take a pose, make a face, turn, or walk
// somewhere; in between they breathe. A pure function of the time.
import { begun, clamp, easeInOut, hash, lerp, pulse, type Pt } from "./geom";
import { faceOf, poseOf, REST, type ArmPose, type FaceSpec } from "./rig";

export type Pose = "rest" | "open" | "point" | "raise" | "shrug" | "chin" | "chest" | "hips" | "wave" | "present" | "fists" | "cross";
export type Mood = "neutral" | "deadpan" | "smug" | "happy" | "joy" | "excited" | "worried" | "sheepish" | "sad" | "angry" | "surprised" | "shocked" | "skeptical" | "thinking" | "sly" | "proud" | "amused" | "laugh";
export interface Cue {
  /** second of the film */
  at: number;
  do?: Pose; face?: Mood;
  /** which side they turn to: -1 left, 0 to us, 1 right */
  turn?: -1 | 0 | 1;
  /** they walk to this x, z of the place; `pace` in metres a second (1.1) */
  to?: Pt; pace?: number;
  /** instead of `do`: where each hand is, metres [out from the middle of the body, up from the ground]. The first is the hand that holds */
  hands?: readonly [Pt, Pt];
  /** bent forward, radians; and 0 to 1: how far they look down */
  bow?: number; down?: number;
}
export interface Acting {
  arms: readonly [ArmPose, ArmPose]; lift: number; lean: number; crouch: number; tilt: number; nod: number; bow: number; down: number;
  turn: number; /** the way they walk, radians from facing us */ heading: number;
  walk: number; stride: number; face: FaceSpec; blink: boolean;
}

const PX = 0.00278, SHOULDER: Pt = [0.245, 1.0];
/** Seconds a change of pose takes. */
const SETTLE = 0.8;
/** How far somebody who walks across turns, radians. */
const SIDE = 0.95;
const SLOW = 0.45, GUSTO = 0.8, PACE = 1.1, STRIDE = 0.8;

interface Play { main?: Pt; off?: Pt; lift?: number; lean?: number; crouch?: number; head?: number; nod?: number }
/** How each pose goes on moving. `s` = its own slow seconds. */
const PLAY: Readonly<Record<Pose, (s: number) => Play>> = {
  rest: (s) => ({ lean: 0.035 * Math.sin(s * 2.4), head: 0.09 * Math.sin(s * 1.9), crouch: 4 + 4 * Math.sin(s * 4.8) }),
  open: (s) => ({ main: [12 * Math.sin(s * 6), -24 * pulse(s, 0.5)], lean: 0.05 * Math.sin(s * 3), head: 0.07 * Math.sin(s * 3.2), crouch: 9 * pulse(s, 0.5) }),
  point: (s) => ({ main: [36 * pulse(s, 0.55) - 14, -8 * pulse(s, 0.55)], lean: 0.1 * pulse(s, 0.55), nod: 7 * pulse(s, 0.55) }),
  raise: (s) => ({ main: [6 * Math.sin(s * 12), -34 * Math.abs(Math.sin(s * 6.4))], crouch: 12 * Math.abs(Math.cos(s * 6.4)), head: 0.06 * Math.sin(s * 6.4) }),
  shrug: (s) => ({ main: [8 * pulse(s, 0.7), -30 * pulse(s, 0.7)], off: [8 * pulse(s, 0.7), -30 * pulse(s, 0.7)], lift: 16 * pulse(s, 0.7), head: 0.13 * Math.sin(s * 5.2) }),
  chin: (s) => ({ main: [2, 7 * Math.sin(s * 13)], head: 0.1 * Math.sin(s * 2.2), lean: 0.04 * Math.sin(s * 1.8) }),
  chest: (s) => ({ main: [10 * Math.sin(s * 4.4), -16 * pulse(s, 0.6)], head: 0.07 + 0.05 * Math.sin(s * 4.4), nod: 5 * pulse(s, 0.6) }),
  hips: (s) => ({ lean: 0.055 * Math.sin(s * 4.2), head: -0.07 * Math.sin(s * 4.2), crouch: 5 * Math.abs(Math.sin(s * 4.2)) }),
  wave: (s) => ({ main: [46 * Math.sin(s * 11), -6 * Math.abs(Math.cos(s * 11))], lean: 0.06 * Math.sin(s * 5.5), head: 0.08 * Math.sin(s * 5.5) }),
  present: (s) => ({ main: [28 * pulse(s, 0.6) - 8, -18 * pulse(s, 0.6)], lean: 0.08 * pulse(s, 0.6), nod: 6 * pulse(s, 0.6) }),
  fists: (s) => ({ main: [4, -44 * Math.max(0, Math.sin(s * 10))], off: [4, -44 * Math.max(0, -Math.sin(s * 10))], crouch: 12 * Math.abs(Math.cos(s * 10)) }),
  cross: (s) => ({ nod: 8 * pulse(s, 0.62), lean: 0.035 * Math.sin(s * 3), head: 0.05 * Math.sin(s * 3) }),
};

const toward = (a: ArmPose, b: ArmPose, k: number): ArmPose => ({
  el: [lerp(a.el[0], b.el[0], k), lerp(a.el[1], b.el[1], k)], hand: [lerp(a.hand[0], b.hand[0], k), lerp(a.hand[1], b.hand[1], k)], kind: b.kind, over: k > 0.3 ? b.over : a.over,
});
const nudge = (a: ArmPose, by: Pt, k: number): ArmPose => ({ ...a, hand: [a.hand[0] + by[0] * k, a.hand[1] + by[1] * k], el: [a.el[0] + by[0] * k * 0.4, a.el[1] + by[1] * k * 0.4] });
/** The arm that brings a hand to a spot, its elbow hanging a little out and down. */
const armTo = ([out, up]: Pt): ArmPose => {
  const [x, y] = [(out - SHOULDER[0]) / PX, (SHOULDER[1] - up) / PX];
  return { el: [x * 0.5 + 12, y * 0.5 + 34], hand: [x + 44, y - 378], kind: "fist", over: true };
};

interface Held { arms: readonly [ArmPose, ArmPose]; lift: number; play: Pose | null; side: 1 | -1; /** the first arm is the one that acts */ first: boolean }
function held(c: Cue | undefined, turn: number, holds: boolean, right: 1 | -1): Held {
  const side = turn < 0 ? -1 : 1, first = holds || side === right;
  if (c?.hands) return { arms: [armTo(c.hands[0]), armTo(c.hands[1])], lift: 0, play: null, side, first };
  const id = c?.do ?? "rest", p = poseOf(id, holds);
  return { arms: first ? [p.main, p.off] : [p.off, p.main], lift: p.lift, play: id, side, first };
}

export interface Where { x: number; z: number; heading: number; walk: number; stride: number }
/** Where they are: every walk begins where the one before it stopped. */
export function whereAt(start: Pt, cues: readonly Cue[], t: number): Where {
  const walks = cues.filter((c) => c.to && c.at <= t);
  let [x, z] = start, stride = 0;
  for (const [i, c] of walks.entries()) {
    const to = c.to!, far = Math.hypot(to[0] - x, to[1] - z), need = Math.max(0.3, far / (c.pace ?? PACE)), end = Math.min(t, walks[i + 1]?.at ?? t), u = clamp((end - c.at) / need);
    const e = lerp(u, easeInOut(u), 0.6), going = i === walks.length - 1 && u < 1 && far > 0.05, edge = Math.min(1, (end - c.at) / 0.25, (need - (end - c.at)) / 0.25);
    stride += (e * far) / STRIDE;
    const way = Math.atan2(to[0] - x, to[1] - z), turned = Math.abs(way) < 2.1 ? clamp(way, -SIDE, SIDE) : way; // flat people are never seen from their thin side
    [x, z] = [lerp(x, to[0], e), lerp(z, to[1], e)];
    if (going) return { x, z, stride, walk: easeInOut(edge), heading: turned * easeInOut(edge) };
  }
  return { x, z, stride, walk: 0, heading: 0 };
}

export function actAt(cues: readonly Cue[], where: Where, o: { holds: boolean; right: 1 | -1; seed: number }, t: number): Acting {
  // what a cue leaves out stays as it was
  const rows = cues.reduce<Cue[]>((all, c) => { const last = all[all.length - 1]; const pose = c.do || c.hands ? { do: c.do, hands: c.hands } : { do: last?.do, hands: last?.hands }; return [...all, { ...last, ...c, ...pose }]; }, []);
  const i = Math.max(0, begun(rows, (c) => c.at, t)), now = rows[i], was = i ? rows[i - 1] : now, s = now ? t - now.at : 0, u = i ? easeInOut(s / SETTLE) : 1;
  const [a, b] = [held(was, was?.turn ?? 0, o.holds, o.right), held(now, now?.turn ?? 0, o.holds, o.right)];
  const own = t * SLOW + (o.seed % 7) * 0.13, k = GUSTO * (1 - 0.9 * Math.sin(Math.PI * u)) * (1 - 0.7 * where.walk);
  const move = b.play ? PLAY[b.play](own) : { lean: 0.02 * Math.sin(own * 2.4), head: 0.04 * Math.sin(own * 1.9) }, still: Pt = [0, 0];
  const each = (j: 0 | 1): ArmPose => { const main = (j === 0) === b.first; return nudge(toward(a.arms[j], b.arms[j], u), (main ? move.main : move.off) ?? still, k); };
  const free = (j: 0 | 1): ArmPose => (where.walk && !(o.holds && j === 0) && b.play === "rest" ? toward(each(j), REST, where.walk) : each(j));
  const eyes = (t + hash(o.seed) * 2.6) % 2.6;
  return {
    arms: [free(0), free(1)], lift: lerp(a.lift, b.lift, u) + (move.lift ?? 0) * k, lean: b.side * (move.lean ?? 0) * k, crouch: (move.crouch ?? 0) * k, tilt: b.side * (move.head ?? 0) * k, nod: (move.nod ?? 0) * k,
    bow: lerp(was?.bow ?? 0, now?.bow ?? 0, u), down: lerp(was?.down ?? 0, now?.down ?? 0, u), turn: lerp(was?.turn ?? 0, now?.turn ?? 0, u) * (1 - where.walk),
    heading: where.heading, walk: where.walk, stride: where.stride, face: faceOf((u > 0.35 ? now?.face : was?.face) ?? "neutral"), blink: eyes > 2.48,
  };
}
