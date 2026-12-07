// Camera moves for a 2D style: a move is a small change of zoom, pan and roll over the length of the shot, laid on
// top of the framing's own size. The SDK keeps the picture from ever showing past the edge of the set.
import type { Framing } from "@lore/shared";
import { DEFAULT_CAMERA_MOVES } from "./defaults";
import { clamp } from "./stage";
import type { CameraMoveDef, CameraOffset } from "./types";

/** How big each framing shows the stage (1 = the whole set fills the frame). */
export const FRAMING_SCALE: Record<Framing, number> = { wide: 1.12, medium: 1.32, close: 1.7, insert: 2.2 };

const ease = (t: number) => t * t * (3 - 2 * t);
const out = (t: number) => 1 - (1 - t) ** 3;
const ZERO: CameraOffset = { zoom: 0, panX: 0, panY: 0, roll: 0 };

type Move = CameraMoveDef["move"];

/** The default moves. Ids match `DEFAULT_CAMERA_MOVES`. Every style gets all of them unless it lists its own. */
export const DEFAULT_MOVES: Record<string, Move> = {
  push: ({ t, intensity }) => ({ ...ZERO, zoom: ease(t) * 0.16 * intensity }),
  punch_in: ({ t, intensity }) => ({ ...ZERO, zoom: out(Math.min(1, t * 2.2)) * 0.2 * intensity }),
  pull_out: ({ t, intensity }) => ({ ...ZERO, zoom: (1 - ease(t)) * 0.16 * intensity }),
  crane_down: ({ t, intensity }) => ({ ...ZERO, panY: (0.5 - ease(t)) * 0.05 * intensity, zoom: 0.03 * ease(t) * intensity }),
  crane_up: ({ t, intensity }) => ({ ...ZERO, panY: (ease(t) - 0.5) * 0.05 * intensity, zoom: -0.03 * ease(t) * intensity }),
  tilt_reveal: ({ t, intensity }) => ({ ...ZERO, panY: (0.5 - ease(t)) * 0.07 * intensity, zoom: 0.04 * intensity }),
  orbit: ({ t, intensity, side }) => ({ zoom: 0.05 * intensity, panX: side * (ease(t) - 0.5) * 0.08 * intensity, panY: 0, roll: side * (ease(t) - 0.5) * 2.4 * intensity }),
  track: ({ t, intensity, side }) => ({ ...ZERO, panX: side * (ease(t) - 0.5) * 0.12 * intensity, zoom: 0.02 * intensity }),
  swoop: ({ t, intensity, side }) => ({ zoom: ease(t) * 0.12 * intensity, panX: side * (0.5 - ease(t)) * 0.06 * intensity, panY: 0, roll: side * (1 - ease(t)) * 2.8 * intensity }),
};

/** The default moves with their motion, as a list you can spread into your own `cameraMoves`. */
export const DEFAULT_CAMERA_MOVE_DEFS: CameraMoveDef[] = DEFAULT_CAMERA_MOVES.map((e) => ({
  ...e,
  move: DEFAULT_MOVES[e.id] ?? (() => ZERO),
}));

export interface CameraState {
  /** Total scale of the stage layer. */
  scale: number;
  /** Translation in pixels, after scaling about `origin`. */
  tx: number;
  ty: number;
  /** Degrees. */
  roll: number;
  /** Where the scaling is anchored, in pixels. */
  origin: { x: number; y: number };
}

/**
 * The camera at time `t` (0..1) of a shot. `focus` is where the framing zooms to, as fractions of the frame
 * (usually the cast). The pan is limited to what the zoom hides, so the edge of the set never shows.
 */
export function cameraAt(args: {
  move: Move;
  framing: Framing;
  intensity: number;
  side: 1 | -1;
  t: number;
  focus: { x: number; y: number };
  width: number;
  height: number;
}): CameraState {
  const { framing, intensity, side, width, height } = args;
  const t = clamp(args.t, 0, 1);
  const o = args.move({ t, intensity: clamp(intensity, 0, 1), side });
  const scale = FRAMING_SCALE[framing] * Math.max(0.5, 1 + o.zoom);
  const origin = { x: clamp(args.focus.x, 0.2, 0.8) * width, y: clamp(args.focus.y, 0.25, 0.75) * height };
  const covers = (sc: number, tx: number, ty: number) => covered({ scale: sc, tx, ty, roll: o.roll, origin }, width, height);
  // A roll (or an off-centre zoom) needs extra cover: grow the picture until it fills the frame with no pan at all...
  let s = Math.max(scale, 1);
  if (!covers(s, 0, 0)) {
    let big = s * 1.6;
    for (let i = 0; i < 6 && !covers(big, 0, 0); i++) big *= 1.3;
    for (let i = 0; i < 24; i++) {
      const mid = (s + big) / 2;
      if (covers(mid, 0, 0)) big = mid;
      else s = mid;
    }
    s = big;
  }
  // ...then take as much of the requested pan as still leaves no edge showing.
  const want = { x: o.panX * width, y: o.panY * height };
  let lo = 0;
  let hi = 1;
  if (covers(s, want.x, want.y)) lo = 1;
  else for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (covers(s, want.x * mid, want.y * mid)) lo = mid;
    else hi = mid;
  }
  const tx = want.x * lo;
  const ty = want.y * lo;
  return { scale: s, tx, ty, roll: o.roll, origin };
}

/** True when the stage layer, moved like this, still covers the whole frame (its four corners map inside the stage). */
export function covered(c: CameraState, width: number, height: number): boolean {
  const a = (-c.roll * Math.PI) / 180;
  const eps = 0.5;
  for (const [x, y] of [[0, 0], [width, 0], [0, height], [width, height]] as const) {
    const dx = x - c.origin.x - c.tx;
    const dy = y - c.origin.y - c.ty;
    const sx = (dx * Math.cos(a) - dy * Math.sin(a)) / c.scale + c.origin.x;
    const sy = (dx * Math.sin(a) + dy * Math.cos(a)) / c.scale + c.origin.y;
    if (sx < -eps || sx > width + eps || sy < -eps || sy > height + eps) return false;
  }
  return true;
}

/** CSS for the stage layer. */
export function cameraTransform(c: CameraState): { transform: string; transformOrigin: string } {
  return {
    transform: `translate(${c.tx.toFixed(2)}px, ${c.ty.toFixed(2)}px) rotate(${c.roll.toFixed(3)}deg) scale(${c.scale.toFixed(4)})`,
    transformOrigin: `${c.origin.x.toFixed(1)}px ${c.origin.y.toFixed(1)}px`,
  };
}

/** Where a point of the stage lands on screen with this camera (for labels that follow a character). */
export function throughCamera(p: { x: number; y: number }, c: CameraState): { x: number; y: number } {
  const dx = p.x - c.origin.x;
  const dy = p.y - c.origin.y;
  const a = (c.roll * Math.PI) / 180;
  const sx = dx * c.scale;
  const sy = dy * c.scale;
  return {
    x: c.origin.x + c.tx + sx * Math.cos(a) - sy * Math.sin(a),
    y: c.origin.y + c.ty + sx * Math.sin(a) + sy * Math.cos(a),
  };
}
