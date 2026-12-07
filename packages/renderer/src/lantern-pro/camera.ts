// Camera for a ShotList shot: a named move (moves.ts grammar) applied to a framing that is computed from who and what
// is in the shot. Rules carried over from the engine's notes (STYLE.md, SKILL.md):
//  - every shot carries ONE named, visible move; progress runs on REAL time with gentle easing (glide keep 0.8), so the
//    camera never surges, slows and surges again;
//  - moves keep only ~30 % of their raw travel and drift around the middle framing (TOTO "CALM 0.3");
//  - no snap zooms or vertigo; consecutive cuts change the angle by >= 30 deg of yaw.
import type { Framing, Shot } from "@lore/shared";
import { Frame, Move, V3 as EV3, along, cam as camOf, easeOutK, glide, swoop as swoopMove } from "../engine/moves";
import { rnd } from "../engine/puppet";
import type { CameraRig, ResolvedCast, ResolvedProp, SetSpec, V3 } from "./types";

/** Progress ease: smootherstep blended 80 % toward linear (McDonald's note: real time, gentle). */
export const EASE_KEEP = 0.8;
/** Fraction of the raw move travel kept at intensity 1 (Toto: the approved level was ~30 % of the dramatic one). */
export const CALM = 0.6;
/** Travel factor for an intensity in 0..1: a shot always drifts a little, never parks. */
export const travel = (intensity: number) => CALM * (0.2 + 0.8 * Math.max(0, Math.min(1, intensity)));

const HEAD_Y = 1.55;
const CHEST_Y = 1.3;

export interface Subject {
  kind: "cast" | "prop" | "home";
  center: V3;
  /** horizontal spread between the outermost people (m) */
  spread: number;
  /** size of the hero object for inserts (m) */
  size: number;
}

export function subjectOf(cast: ResolvedCast[], props: ResolvedProp[], set: SetSpec): Subject {
  if (cast.length) {
    const xs = cast.map((c) => c.at[0]);
    const zs = cast.map((c) => c.at[2]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const spread = Math.hypot(Math.max(...xs) - Math.min(...xs), (Math.max(...zs) - Math.min(...zs)) * 0.5);
    return { kind: "cast", center: [cx, CHEST_Y, cz], spread, size: 0.6 };
  }
  const p = props[0];
  if (p) return { kind: "prop", center: [p.at[0], p.at[1] + p.def.size[1] / 2, p.at[2]], spread: 0, size: Math.max(...p.def.size) };
  return { kind: "home", center: set.home, spread: 0, size: 0.6 };
}

const WIDTH_PER_DIST = 0.4; // portrait frame width ~ 0.4 x distance at fov 36-40

interface Base {
  frame: Frame;
  dof: number;
}

/** The framing's middle frame (set coordinates) before limits are applied. */
export function framingFrame(framing: Framing, s: Subject, set: SetSpec, yaw: number): Base {
  const heroInsert = s.kind === "prop" || framing === "insert";
  const castY = s.kind === "cast" ? CHEST_Y : s.center[1];
  switch (framing) {
    case "insert": {
      const size = s.kind === "prop" ? s.size : 0.5;
      const target: V3 = s.kind === "prop" ? s.center : [s.center[0], 1.05, s.center[2]];
      const dist = Math.max(1.1, size * 2.6 + (s.kind === "cast" ? 0.9 : 0.4));
      return { frame: { target, dist, height: dist * 0.12, yaw, fov: 36 }, dof: 14 };
    }
    case "close": {
      const dist = Math.min(3.2, 2.1 + s.spread * 0.55);
      const target: V3 = s.kind === "cast" ? [s.center[0], HEAD_Y - 0.12, s.center[2]] : [s.center[0], Math.max(s.center[1], 1.0), s.center[2]];
      return { frame: { target, dist, height: 0.04, yaw, fov: 34 }, dof: 10 };
    }
    case "medium": {
      const width = s.spread + (heroInsert && s.kind === "prop" ? s.size : 1.6);
      const dist = Math.max(3.2, width / WIDTH_PER_DIST);
      const target: V3 = [s.center[0], s.kind === "cast" ? castY + 0.05 : s.center[1] + 0.25, s.center[2]];
      return { frame: { target, dist, height: -0.1, yaw, fov: 38 }, dof: 6 };
    }
    case "wide":
    default: {
      const width = s.spread + 3.4;
      const dist = Math.max(5.5, width / WIDTH_PER_DIST);
      const target: V3 = [s.center[0], s.kind === "cast" ? 1.45 : Math.max(1.2, s.center[1]), s.center[2]];
      return { frame: { target, dist, height: 0.55 * (dist / 6), yaw, fov: set.indoor ? 42 : 40 }, dof: 3 };
    }
  }
}

/** Pull a frame inside the set's camera limits by shortening its distance (never by moving the target). */
export function fitFrame(F: Frame, set: SetSpec): Frame {
  const y = (F.yaw * Math.PI) / 180;
  let dist = Math.min(F.dist, set.maxDist);
  const dz = Math.cos(y), dx = Math.sin(y);
  if (dz > 0.05) dist = Math.min(dist, Math.max(0.9, (set.camZMax - F.target[2]) / dz));
  if (Math.abs(dx) > 0.05) {
    const room = dx > 0 ? set.camXMax - F.target[0] : set.camXMax + F.target[0];
    dist = Math.min(dist, Math.max(0.9, room / Math.abs(dx)));
  }
  const height = Math.max(F.height, (set.minHeight ?? 0.45) - F.target[1]);
  return { ...F, dist: Math.max(0.9, dist), height };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpF = (A: Frame, B: Frame, t: number): Frame => ({
  target: [lerp(A.target[0], B.target[0], t), lerp(A.target[1], B.target[1], t), lerp(A.target[2], B.target[2], t)] as EV3,
  dist: lerp(A.dist, B.dist, t), height: lerp(A.height, B.height, t), yaw: lerp(A.yaw, B.yaw, t), fov: lerp(A.fov, B.fov, t),
  roll: lerp(A.roll ?? 0, B.roll ?? 0, t), lookLift: lerp(A.lookLift ?? 0, B.lookLift ?? 0, t),
});

/**
 * The named moves, each drifting around the middle framing `F`. `k` = travel factor (0..CALM),
 * `dir` alternates +1/-1 per shot so orbits and tracks do not always go the same way.
 */
export const MOVE_BUILDERS: Record<string, (F: Frame, k: number, dir: 1 | -1) => Move> = {
  push: (F, k) => ({ a: { ...F, dist: F.dist * (1 + 0.5 * 0.5 * k), height: F.height * (1 + 0.15 * k) }, b: { ...F, dist: F.dist * (1 - 0.5 * 0.5 * k), height: F.height * (1 - 0.15 * k) } }),
  // lands on a word: fast ease-out, ends at the framing instead of drifting around it
  punch_in: (F, k) => ({ a: { ...F, dist: F.dist * (1 + 0.45 * k) }, b: F, ease: easeOutK }),
  pull_out: (F, k) => ({ a: { ...F, dist: F.dist * (1 - 0.5 * 0.9 * k), height: F.height - 0.15 * F.dist * k }, b: { ...F, dist: F.dist * (1 + 0.5 * 0.9 * k), height: F.height + 0.15 * F.dist * k } }),
  crane_down: (F, k) => { const r = 2.6 * k; return { a: { ...F, height: F.height + r / 2, lookLift: (F.lookLift ?? 0) + r * 0.3 }, b: { ...F, height: F.height - r / 2, lookLift: (F.lookLift ?? 0) - r * 0.1 } }; },
  crane_up: (F, k) => { const r = 2.6 * k; return { a: { ...F, height: F.height - r / 2, lookLift: (F.lookLift ?? 0) - r * 0.1 }, b: { ...F, height: F.height + r / 2, lookLift: (F.lookLift ?? 0) + r * 0.3 } }; },
  tilt_reveal: (F, k) => ({ a: { ...F, lookLift: (F.lookLift ?? 0) + 3.2 * k }, b: F }),
  orbit: (F, k, dir) => { const d = 40 * k * dir; return { a: { ...F, yaw: F.yaw - d / 2 }, b: { ...F, yaw: F.yaw + d / 2 } }; },
  track: (F, k, dir) => {
    const y = (F.yaw * Math.PI) / 180, d = 1.6 * k * dir, rx = Math.cos(y), rz = -Math.sin(y);
    const sl = (s: number): EV3 => [F.target[0] + rx * d * s, F.target[1], F.target[2] + rz * d * s];
    return { a: { ...F, target: sl(-0.5) }, b: { ...F, target: sl(0.5) } };
  },
  swoop: (F, k, dir) => { const m = swoopMove({ ...F, yaw: F.yaw }, 24 * dir * (k / CALM), 0.3 * (k / CALM) * 0.6, 4 * (k / CALM)); return m; },
};

/** Yaw (deg) of the shot's middle framing: alternates sides cut after cut, so every cut turns >= 30 deg. */
export function shotYaw(index: number, shotId: string, set: SetSpec): number {
  const sign = index % 2 === 0 ? 1 : -1;
  const mag = 17 + 7 * rnd(shotId.length * 31 + index, 3);
  return sign * Math.min(mag, set.yawMax);
}

export interface CameraInput {
  shot: Shot;
  index: number;
  cast: ResolvedCast[];
  props: ResolvedProp[];
  set: SetSpec;
  /** the previous shot's end frame, set only when this shot is a `match` continuation in the same set */
  continueFrom?: Frame;
}

export function cameraRig(inp: CameraInput): CameraRig {
  const { shot, index, set } = inp;
  const subject = subjectOf(inp.cast, inp.props, set);
  const yaw = shotYaw(index, shot.id, set);
  const base = framingFrame(shot.camera.framing, subject, set, yaw);
  const build = MOVE_BUILDERS[shot.camera.move] ?? MOVE_BUILDERS.push!;
  const move = build(base.frame, travel(shot.camera.intensity), index % 2 === 0 ? 1 : -1);
  let a = fitFrame(move.a, set), b = fitFrame(move.b, set);
  if (inp.continueFrom) a = inp.continueFrom;
  return { a, b, focus: subject.center, dof: base.dof, keep: EASE_KEEP, ...(move.ease === easeOutK ? { keep: -1 } : {}) } as CameraRig;
}

/** The camera at progress u (0..1) of a shot, in set coordinates. */
export function cameraAtProgress(rig: CameraRig, u: number) {
  const ease = rig.keep < 0 ? easeOutK : (x: number) => glide(x, rig.keep);
  return along({ a: rig.a, b: rig.b, ease }, u);
}

export { camOf };
