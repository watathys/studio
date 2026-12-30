// The acting: what a person's body does at every moment of a shot. They arrive (walk in, drop in, skid, spring up, spin
// on), hit the pose with a bounce, keep playing it, and do something new on every beat. Pure data for every flat style.
import { clamp, easeInOut, easeOut, hash, land, lerp, pulse, springIn, TAU, type Pt } from "./geom";
import { faceOf, poseOf, REST, type ArmPose, type BodyPose, type FaceSpec } from "./rig";

export type Entrance = "there" | "walk" | "slide" | "hop" | "pop" | "spin";
export type Accent = "hop" | "double" | "lean_in" | "shake" | "step" | "slump";

/** One drawing of a body. Feet at (0, 0), 560 tall; x points the way they face. */
export interface Gesture {
  main: ArmPose; off: ArmPose; lift: number;
  /** the upper body's bend from the hips, radians, forwards positive */
  lean: number;
  /** how far the hips drop, with the knees bending */
  crouch: number;
  head: { a: number; dx: number; dy: number };
  /** the near and far foot, from where they stand; y negative = lifted */
  feet: readonly [Pt, Pt];
  face: FaceSpec;
  blink: boolean;
}
/** Where the whole body is, from its mark, in plate pixels, plus its squash. */
export interface Actor { dx: number; dy: number; sx: number; sy: number; turn: number; facing: -1 | 0 | 1; look: -1 | 0 | 1; g: Gesture }

export interface Part {
  /** a peaceful film: they stroll in, settle into a pose and breathe */
  calm?: boolean;
  /** how quickly they do that, 1 = peaceful */
  tempo?: number;
  /** there are words over their head: no sparkles there */
  wordsAbove?: boolean;
  pose: string; /** the pose they change to on the last beat */ then: string; face: string; holds?: string | undefined; facing: -1 | 0 | 1;
  entrance: Entrance;
  /** which way they come from: -1 = from the left */
  from: 1 | -1;
  /** seconds after the shot starts that they begin, and that the beats land */
  delay: number; beats: readonly { at: number; do: Accent }[];
  /** height on the plate, pixels, and a number of their own */
  h: number; seed: number;
}

const STILL: Pt = [0, 0];
/** Arms and legs of somebody in the air. */
const FLY: ArmPose = { el: [64, -38], hand: [138, -490], kind: "open", over: true };
const TUCK: readonly [Pt, Pt] = [[16, -34], [-12, -58]];
const GUSTO = 1.45; // how big people play it: this is watched on a phone, for two seconds
const LOW = new Set(["sad", "worried", "deadpan", "thinking", "skeptical", "sheepish"]);
export const isLow = (face: string): boolean => LOW.has(face);
const ARRIVE: Readonly<Record<Entrance, number>> = { there: 0, walk: 0.5, slide: 0.36, hop: 0.2, pop: 0.16, spin: 0.34 };

const STROLL = 1.1; // seconds a peaceful walk on takes
const SETTLE = 0.8; // ... and a change of pose
const CALM_GUSTO = 0.8;
const CALM_TIME = 0.45; // how fast a peaceful person moves about, against the others
const settle = (s: number, tempo = 1): number => easeInOut((s * tempo) / SETTLE);

const NEXT: Readonly<Record<string, string>> = { rest: "hips", open: "present", point: "hips", raise: "fists", shrug: "open", chin: "shrug", chest: "present", hips: "cross", wave: "open", present: "chest", fists: "raise", cross: "hips" };
const NEXT_LOW: Readonly<Record<string, string>> = { rest: "chin", open: "shrug", point: "chin", raise: "shrug", shrug: "chin", hips: "chin", wave: "rest", present: "chest", fists: "shrug", cross: "chin" };
/** What somebody does after a pose, in the same breath. */
export const nextPose = (pose: string, face: string): string => (isLow(face) ? NEXT_LOW[pose] : NEXT[pose]) ?? NEXT[pose] ?? pose;

/** The settled drawing of a pose: for somebody who has nothing to do, and for tests. */
export function gestureOf(pose: string, face: string, holds = false): Gesture {
  const p = poseOf(pose, holds);
  return { main: p.main, off: p.off, lift: p.lift, lean: 0, crouch: 0, head: { a: 0, dx: 0, dy: 0 }, feet: [STILL, STILL], face: faceOf(face), blink: false };
}

const toward = (a: ArmPose, b: ArmPose, k: number): ArmPose => ({
  el: [lerp(a.el[0], b.el[0], k), lerp(a.el[1], b.el[1], k)], hand: [lerp(a.hand[0], b.hand[0], k), lerp(a.hand[1], b.hand[1], k)],
  kind: k > 0.5 ? b.kind : a.kind, over: k > 0.3 ? b.over : a.over,
});
const nudge = (a: ArmPose, x: number, y: number, elbow = 0.4): ArmPose => ({ ...a, hand: [a.hand[0] + x, a.hand[1] + y], el: [a.el[0] + x * elbow, a.el[1] + y * elbow] });

interface Play { main?: Pt; off?: Pt; lift?: number; lean?: number; crouch?: number; head?: number; nod?: number; tap?: number; rise?: number }
/** How each pose keeps moving once it has landed. `s` = seconds since then. */
const PLAY: Readonly<Record<string, (s: number) => Play>> = {
  rest: (s) => ({ lean: 0.035 * Math.sin(s * 2.4), head: 0.09 * Math.sin(s * 1.9), crouch: 4 + 4 * Math.sin(s * 4.8) }),
  open: (s) => ({ main: [12 * Math.sin(s * 6), -24 * pulse(s, 0.5)], lean: 0.05 * Math.sin(s * 3), head: 0.07 * Math.sin(s * 3.2), crouch: 9 * pulse(s, 0.5) }),
  point: (s) => ({ main: [36 * pulse(s, 0.55) - 14, -8 * pulse(s, 0.55)], lean: 0.1 * pulse(s, 0.55), nod: 7 * pulse(s, 0.55), crouch: 8 * pulse(s, 0.55) }),
  raise: (s) => ({ main: [6 * Math.sin(s * 12), -34 * Math.abs(Math.sin(s * 6.4))], rise: 26 * Math.abs(Math.sin(s * 6.4)), crouch: 12 * Math.abs(Math.cos(s * 6.4)), head: 0.06 * Math.sin(s * 6.4) }),
  shrug: (s) => ({ main: [8 * pulse(s, 0.7), -30 * pulse(s, 0.7)], off: [8 * pulse(s, 0.7), -30 * pulse(s, 0.7)], lift: 16 * pulse(s, 0.7), head: 0.13 * Math.sin(s * 5.2), lean: 0.03 * Math.sin(s * 2.6) }),
  chin: (s) => ({ main: [2, 7 * Math.sin(s * 13)], head: 0.1 * Math.sin(s * 2.2), lean: 0.04 * Math.sin(s * 1.8), tap: 0.8 * Math.abs(Math.sin(s * 8)) }),
  chest: (s) => ({ main: [10 * Math.sin(s * 4.4), -16 * pulse(s, 0.6)], head: 0.07 + 0.05 * Math.sin(s * 4.4), nod: 5 * pulse(s, 0.6), lean: 0.03 * Math.sin(s * 2.2) }),
  hips: (s) => ({ lean: 0.055 * Math.sin(s * 4.2), head: -0.07 * Math.sin(s * 4.2), tap: Math.abs(Math.sin(s * 8.4)), crouch: 5 * Math.abs(Math.sin(s * 4.2)) }),
  wave: (s) => ({ main: [46 * Math.sin(s * 11), -6 * Math.abs(Math.cos(s * 11))], lean: 0.06 * Math.sin(s * 5.5), head: 0.08 * Math.sin(s * 5.5), rise: 10 * Math.abs(Math.sin(s * 5.5)) }),
  present: (s) => ({ main: [28 * pulse(s, 0.6) - 8, -18 * pulse(s, 0.6)], lean: 0.08 * pulse(s, 0.6), nod: 6 * pulse(s, 0.6), crouch: 7 * pulse(s, 0.6) }),
  fists: (s) => ({ main: [4, -44 * Math.max(0, Math.sin(s * 10))], off: [4, -44 * Math.max(0, -Math.sin(s * 10))], crouch: 12 * Math.abs(Math.cos(s * 10)), rise: 16 * Math.abs(Math.sin(s * 10)), lean: 0.05 * Math.sin(s * 10) }),
  cross: (s) => ({ tap: Math.abs(Math.sin(s * 7.6)), nod: 8 * pulse(s, 0.62), lean: 0.035 * Math.sin(s * 3), head: 0.05 * Math.sin(s * 3) }),
};

/** Two feet that walk: `p` in strides. */
const stride = (p: number, size = 1): readonly [Pt, Pt] => {
  const foot = (q: number): Pt => [58 * size * Math.sin(q * TAU), -34 * size * Math.max(0, Math.cos(q * TAU))];
  return [foot(p), foot(p + 0.5)];
};
/** Plate pixels a person of height `h` covers in one full stride. */
export const strideLength = (h: number): number => h * 0.42;

function arrival(p: Part, s: number): { dx: number; dy: number; sx: number; sy: number; turn: number; walking: number; lean: number } {
  const none = { dx: 0, dy: 0, sx: 1, sy: 1, turn: 0, walking: 0, lean: 0 };
  if (p.calm) {
    if (p.entrance !== "walk") return none;
    const left = 1 - easeOut(s / STROLL);
    return { ...none, dx: p.from * p.h * 0.42 * left, walking: left > 0.004 ? 1 : 0, lean: 0.04 * left };
  }
  const T = ARRIVE[p.entrance];
  const after = s - T;
  // a landing squashes, then stretches back
  const squash = after < 0 ? 0 : 0.2 * Math.exp(-after * 11) * Math.cos(after * 26);
  switch (p.entrance) {
    case "walk": {
      const left = 1 - clamp(s / T);
      return { ...none, dx: p.from * p.h * 0.72 * left, walking: left > 0 ? 1 : 0, lean: left > 0 ? 0.1 : -0.1 * land(after, 0.35) };
    }
    case "slide": {
      const left = land(s, 0.62);
      return { ...none, dx: p.from * p.h * 0.85 * left, lean: -0.34 * clamp(left * 1.4, -0.4, 1) };
    }
    case "hop": {
      const u = clamp(s / T);
      return { ...none, dy: -p.h * 1.5 * (1 - u * u), sx: after < 0 ? 0.9 : 1 + squash, sy: after < 0 ? 1.12 : 1 - squash };
    }
    case "pop": {
      const k = Math.max(0.04, springIn(s, 0.36));
      return { ...none, sy: k, sx: clamp(2 - k, 0.75, 1.5) };
    }
    case "spin": {
      const u = clamp(s / T);
      return { ...none, sx: after < 0 ? Math.cos((1 - easeOut(u)) * Math.PI * 3) : 1 + squash * 0.6, sy: 1 - squash * 0.6, dy: -p.h * 0.5 * Math.sin(Math.PI * Math.min(1, 0.35 + u * 0.65)) * (u < 1 ? 1 : 0) };
    }
    default: return none;
  }
}

/** What a beat adds. `j` = seconds since it landed; they gather themselves just before it. */
function accent(kind: Accent, j: number, h: number): { dx: number; dy: number; sx: number; sy: number; gain: number; lean: number; head: number; crouch: number; feet?: readonly [Pt, Pt] } {
  const out = { dx: 0, dy: 0, sx: 1, sy: 1, gain: 0, lean: 0, head: 0, crouch: 0 };
  if (j < -0.12 || j > 1.6) return kind === "slump" && j > 1.6 ? { ...out, crouch: 24, head: 0.24, lean: 0.1 } : kind === "step" && j > 1.6 ? { ...out, dx: h * 0.12 } : kind === "lean_in" && j > 1.6 ? { ...out, lean: 0.13 } : out;
  if (j < 0) return { ...out, crouch: 30 * (1 + j / -0.12) * (kind === "hop" || kind === "double" ? 1 : 0.3) };
  switch (kind) {
    case "hop": {
      const air = 0.34;
      const q = j / air;
      const after = j - air;
      const squash = after < 0 ? 0 : 0.17 * Math.exp(-after * 11) * Math.cos(after * 26);
      return { ...out, dy: q < 1 ? -h * 0.24 * 4 * q * (1 - q) : 0, sx: q < 1 ? 0.95 : 1 + squash, sy: q < 1 ? 1.06 : 1 - squash, gain: 0.35 * Math.exp(-j * 3), ...(q < 1 ? { feet: [[12 * q, -44 * Math.sin(Math.PI * q)], [-10 * q, -66 * Math.sin(Math.PI * q)]] as const } : {}) };
    }
    case "double": return { ...out, gain: 0.5 * Math.exp(-j * 3.2) * Math.cos(j * 13), lean: 0.14 * Math.exp(-j * 4), crouch: 14 * Math.exp(-j * 5) };
    case "lean_in": return { ...out, lean: 0.13 * springIn(j, 0.4), head: 0.05 * springIn(j, 0.4) };
    case "shake": return { ...out, head: 0.22 * Math.sin(j * 22) * Math.exp(-j * 2.4), lean: 0.03 * Math.sin(j * 22) * Math.exp(-j * 2.4) };
    case "step": { const u = clamp(j / 0.4); return { ...out, dx: h * 0.12 * easeOut(u), lean: 0.1 * Math.sin(Math.PI * u), ...(u < 1 ? { feet: stride(u, 0.8) } : {}) }; }
    case "slump": return { ...out, crouch: 24 * springIn(j, 0.5), head: 0.24 * springIn(j, 0.5), lean: 0.1 * springIn(j, 0.5) };
  }
}

const sum = <K extends string>(rows: readonly Record<K, number>[], k: K): number => rows.reduce((n, r) => n + r[k], 0);

/** The person at `s` seconds into the shot. */
export function actAt(p: Part, s: number): Actor {
  const own = Math.max(0, s - p.delay);
  const calm = !!p.calm;
  const tempo = p.tempo ?? 1;
  const T = calm ? (p.entrance === "walk" ? STROLL : 0) : ARRIVE[p.entrance];
  const came = arrival(p, own);
  const hit = own - T * (calm ? 0.5 : p.entrance === "walk" ? 0.85 : 0.6); // the arms start while the body is still arriving
  const k = calm ? (p.entrance === "there" ? 1 : settle(hit, tempo)) : p.entrance === "there" ? 1 + 0.16 * land(own, 0.3) : hit < 0 ? 0 : hit < 0.07 ? -0.14 * (hit / 0.07) : springIn(hit - 0.07);
  const played = calm ? (p.entrance === "there" ? own : Math.max(0, hit - 0.2)) * CALM_TIME * tempo : Math.max(0, hit - 0.2);
  // the change of pose: a small wind-up, then a bounce into the new one
  const last = p.beats[p.beats.length - 1];
  const j = last ? s - last.at - 0.05 : -1;
  const turned = j < 0 ? 0 : calm ? settle(j, tempo) : j < 0.07 ? -0.12 * (j / 0.07) : springIn(j - 0.07);
  const play = (PLAY[turned > 0.5 ? p.then : p.pose] ?? PLAY.rest!)(turned > 0.5 ? (calm ? played : j) : played + (p.seed % 7) * 0.13);
  const ease = (p.entrance === "there" ? 1 : clamp(played / 0.2)) * (calm ? CALM_GUSTO * Math.sqrt(tempo) * (1 - 0.9 * Math.sin(Math.PI * clamp(turned))) : GUSTO);
  const extra = p.beats.map((b) => accent(b.do, calm ? Math.max(0, s - b.at) * 0.5 * tempo : s - b.at, p.h));
  const gain = sum(extra, "gain");
  const [one, two] = [poseOf(p.pose, !!p.holds), poseOf(p.then, !!p.holds)];
  const pose: BodyPose = turned === 0 ? one : { main: toward(one.main, two.main, turned), off: toward(one.off, two.off, turned), lift: lerp(one.lift, two.lift, turned) };
  const falling = p.entrance === "hop" && own < T;
  const still = p.entrance === "hop" ? { ...FLY, kind: p.holds ? "fist" as const : FLY.kind } : p.holds ? { ...REST, kind: "fist" as const } : REST;
  const at = (a: ArmPose, rest: ArmPose, move: Pt = STILL): ArmPose => nudge(toward(rest, a, k + gain), move[0] * ease, move[1] * ease);
  const step = extra.find((e) => e.feet)?.feet;
  const cycle = came.walking ? came.dx / strideLength(p.h) : 0;
  const swing = came.walking ? 60 * Math.sin(cycle * TAU) : 0;
  const tap: Pt = [0, -16 * (play.tap ?? 0) * ease];
  const rise = (play.rise ?? 0) * ease * (p.h / 560);
  const travelling: -1 | 1 = p.from === 1 ? -1 : 1;
  const faced = calm || k > 0.45 || p.entrance === "hop";
  const blinkAt = (s * 1.0 + hash(p.seed) * 2.6) % 2.6;
  const beat = p.beats.find((b) => s >= b.at && s < b.at + 0.5);
  const base = faceOf(p.face);
  const lift = beat && !isLow(p.face) ? 6 : 0;
  return {
    dx: came.dx + sum(extra, "dx") * (p.facing || 1), dy: came.dy + sum(extra, "dy") - rise,
    sx: came.sx * extra.reduce((n, e) => n * e.sx, 1), sy: came.sy * extra.reduce((n, e) => n * e.sy, 1), turn: came.turn,
    facing: came.walking ? travelling : p.facing, look: came.walking ? travelling : p.facing,
    g: {
      main: nudge(at(pose.main, still, play.main), swing, -Math.abs(swing) * 0.2), off: nudge(at(pose.off, p.entrance === "hop" ? FLY : REST, play.off), -swing, -Math.abs(swing) * 0.2),
      lift: (pose.lift + (play.lift ?? 0) * ease) * clamp(k, 0, 1.3),
      lean: came.lean + (play.lean ?? 0) * ease + sum(extra, "lean") * (calm ? 0.4 : 1),
      crouch: Math.max(0, (play.crouch ?? 0) * ease + sum(extra, "crouch") + (came.walking ? 6 + 6 * Math.cos(cycle * TAU * 2) : 0)),
      head: { a: (play.head ?? 0) * ease + sum(extra, "head") + (faced && !calm ? 0.1 * land(hit - 0.1, 0.4) : 0), dx: 0, dy: (play.nod ?? 0) * ease },
      feet: came.walking ? stride(cycle) : falling ? TUCK : step ?? [tap, STILL],
      face: faced ? { ...base, brow: [base.brow[0] + lift, base.brow[1] + lift] } : faceOf("neutral"),
      blink: blinkAt > 2.48 || (!calm && hit > 0 && hit < 0.07 && p.entrance !== "there"),
    },
  };
}

/** Somebody in the background: some stroll across, the rest shift about. */
export function extraAt(e: { who: number; h: number; facing: -1 | 0 | 1; strolls?: boolean; seed: number }, s: number): Actor {
  const g = gestureOf("rest", "neutral");
  const r = hash(e.seed, 3) * 6;
  if (e.strolls && e.facing) {
    const dx = e.facing * s * e.h * 0.34;
    const c = dx / strideLength(e.h) + r;
    const swing = 46 * Math.sin(c * TAU);
    return { dx, dy: 0, sx: 1, sy: 1, turn: 0, facing: e.facing, look: e.facing, g: { ...g, feet: stride(c, 0.85), main: nudge(g.main, -swing, 0), off: nudge(g.off, swing, 0), crouch: 6 + 6 * Math.cos(c * TAU * 2), lean: 0.05 } };
  }
  const b = pulse(s + r, 0.9 + hash(e.seed, 4) * 0.5);
  return { dx: 0, dy: -5 * b, sx: 1, sy: 1, turn: 0, facing: e.facing, look: Math.sin(s * 1.6 + r) > 0.3 ? 1 : Math.sin(s * 1.6 + r) < -0.3 ? -1 : e.facing, g: { ...g, lean: 0.04 * Math.sin(s * 2.4 + r), crouch: 7 * b, head: { a: 0.08 * Math.sin(s * 2.1 + r), dx: 0, dy: 0 }, blink: (s + r) % 2.4 < 0.12 } };
}

/** A style whose people are not built like the shared rig says where the rig's hands and hips end up on them. */
export interface Reach { /** the joint the upper body bends at */ hip: number; /** how much of a crouch they do */ crouch: number; hand: (p: Pt) => Pt }

/** Where the main hand is, from the mark, in plate pixels. */
export function handAt(p: Part, a: Actor, reach: Reach = { hip: HIP_Y, crouch: 1, hand: (q) => q }): Pt {
  const k = p.h / 560;
  const side = a.facing === -1 ? -1 : 1;
  const at = reach.hand(a.g.main.hand);
  const [x, y] = [at[0], at[1] - reach.hip];
  const [c, s] = [Math.cos(a.g.lean), Math.sin(a.g.lean)];
  return [a.dx + side * k * a.sx * (x * c - y * s), a.dy + k * a.sy * (x * s + y * c + reach.hip + a.g.crouch * reach.crouch)];
}
/** The joint the upper body bends at. */
export const HIP_Y = -292;
