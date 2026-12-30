// The one take: a long lens over a model landscape. It looks down so steeply that the sky never shows, is always on the
// move, and swings from place to place. Speeds are measured on the reference (REFERENCE.md). Pure functions.
import type { Pace } from "@lore/shared";
import { clamp, lerp } from "../flat/geom";

/** The reference is peaceful, and so is 1. A steady film travels further in a second and swings over sooner. */
export const TEMPO: Readonly<Record<Pace, { move: number; glide: number }>> = { calm: { move: 1, glide: 1 }, steady: { move: 1.4, glide: 0.72 }, lively: { move: 1.4, glide: 0.72 } };

export const FOV = 30;
const TAN = Math.tan((FOV * Math.PI) / 360);

/** What the lens looks at, how many metres high the picture is there, and from which side and height. */
export interface View { x: number; y: number; z: number; span: number; yaw: number; pitch: number; /** how far behind what it looks at the picture is sharpest, in frame heights */ beyond: number }
export interface CamState { pos: readonly [number, number, number]; look: readonly [number, number, number]; /** metres to what is sharp */ focus: number; span: number }

export function place3(v: View): CamState {
  const d = v.span / (2 * TAN);
  const flat = d * Math.cos(v.pitch);
  return { pos: [v.x + flat * Math.sin(v.yaw), v.y + d * Math.sin(v.pitch), v.z + flat * Math.cos(v.yaw)], look: [v.x, v.y, v.z], focus: d + v.beyond * v.span, span: v.span };
}

type Move = (s: number, dur: number) => Partial<View>;
/** Each move as a change per second; x, y and z are in frame heights (0.055 a second is a tenth of the frame's width). The middle of the shot is where its subject is centred. `side` mirrors them from place to place. */
const MOVES: Readonly<Record<string, Move>> = {
  push: (s, d) => ({ x: 0.055 * (s - d / 2), z: -0.03 * (s - d / 2), span: -0.03 * s, yaw: 0.03 * s }),
  punch_in: (s, d) => { const k = clamp((s - d * 0.4) / 0.9); return { x: 0.045 * (s - d / 2), span: -0.012 * s - 0.22 * k * k * (3 - 2 * k) }; },
  pull_out: (s, d) => ({ x: 0.045 * (s - d / 2), z: 0.02 * (s - d / 2), span: 0.055 * s - 0.1, pitch: 0.02 * s }),
  crane_down: (s, d) => ({ x: 0.05 * (s - d / 2), pitch: 0.18 * (1 - clamp(s / d)), span: 0.08 - 0.035 * s }),
  crane_up: (s, d) => ({ x: 0.045 * (s - d / 2), pitch: 0.065 * s, span: 0.045 * s - 0.04 }),
  tilt_reveal: (s, d) => { const k = clamp(s / (d * 0.6)); return { x: 0.045 * (s - d / 2), z: -0.12 * (1 - k * k * (3 - 2 * k)), span: -0.012 * s }; },
  orbit: (s, d) => ({ yaw: 0.17 * (s - d / 2), x: 0.04 * (s - d / 2) }),
  track: (s, d) => ({ x: 0.085 * (s - d / 2), yaw: 0.02 * s }),
  swoop: (s, d) => { const k = 1 - clamp(s / (d * 0.8)); return { x: 0.045 * (s - d / 2), yaw: 0.28 * k * k + 0.02 * s, pitch: 0.12 * k * k, span: 0.14 * k * k - 0.015 * s }; },
};
export const MOVE_IDS: readonly string[] = Object.keys(MOVES);

export function drift(move: string, v: View, s: number, dur: number, intensity: number, side: 1 | -1, /** 1 over open land, less where people must stay in the picture */ roam = 1, quick = 1): View {
  const m = (MOVES[move] ?? MOVES.push!)(s, dur);
  const k = (0.75 + 0.5 * intensity) * quick;
  const along = clamp(m.x ?? 0, -0.11, 0.11) * v.span * k * side * roam;
  return {
    x: v.x + along * Math.cos(v.yaw), y: v.y + (m.y ?? 0) * v.span * k, z: v.z - along * Math.sin(v.yaw) + (m.z ?? 0) * v.span * k,
    span: v.span * (1 + (m.span ?? 0) * k), yaw: v.yaw + (m.yaw ?? 0) * k * side, pitch: v.pitch + (m.pitch ?? 0) * k, beyond: v.beyond,
  };
}

/** Seconds the swing into a shot takes: it must have landed before the shot is over. */
export const glideTime = (dur: number, stays: boolean, quick = 1): number => Math.min((stays ? 1.15 : 1.7) * quick, dur * (stays ? 0.55 : 0.64));

/** From one view to the next: eased at both ends, and on a long way it draws back, so that the land goes by more slowly and the next place is seen coming. */
export function mixView(a: View, b: View, u: number, stays: boolean): View {
  if (u >= 1) return b;
  const q = clamp(u);
  const k = q * q * (3 - 2 * q);
  const lift = stays ? 0 : Math.sin(Math.PI * k) * 2.8;
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), span: lerp(a.span, b.span, k) + lift, yaw: lerp(a.yaw, b.yaw, k), pitch: lerp(a.pitch, b.pitch, k), beyond: lerp(a.beyond, b.beyond, k) };
}
