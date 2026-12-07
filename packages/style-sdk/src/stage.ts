// The stage: how a floor position [x, z] from the ShotList becomes a place in the 1080 x 1920 frame.
//
//   x: -3 (left) .. +3 (right), metres across the stage.
//   z: -3 (far, near the back wall) .. +3 (near the camera).
//
// The floor line (where feet touch at z = 0) is at 66 % of the frame height, so standing characters sit above the
// captions (which live at 70 %). Things further away sit higher and smaller; things nearer sit lower and bigger.
// Sets should paint their floor to match: the horizon is at 42 % and the front edge of the stage at about 84 %.
import { HEIGHT, WIDTH } from "@lore/shared";

export const STAGE = {
  width: WIDTH,
  height: HEIGHT,
  /** x and z range the planner may use. Positions outside it are pulled back in. */
  xMax: 3.5,
  zMin: -3,
  zMax: 3,
  /** Fractions of the frame height. */
  horizon: 0.42,
  floor: 0.66,
  /** Pixels per metre across, at z = 0. */
  metre: WIDTH / 6,
} as const;

/** Depth scale: 1 at z = 0, 0.64 at the back, 1.36 at the front. */
export const depthScale = (z: number): number => 1 + clamp(z, STAGE.zMin, STAGE.zMax) * 0.12;

export interface StagePoint {
  /** Pixel position of the feet (bottom centre). */
  x: number;
  y: number;
  /** Multiply the nominal size by this. */
  scale: number;
  /** Paint order: bigger is in front. */
  order: number;
}

export function stagePoint(at: readonly [number, number], width: number = STAGE.width, height: number = STAGE.height): StagePoint {
  const z = clamp(at[1], STAGE.zMin, STAGE.zMax);
  const x = clamp(at[0], -STAGE.xMax, STAGE.xMax);
  const scale = depthScale(z);
  const metre = (width / STAGE.width) * STAGE.metre;
  return {
    x: width / 2 + x * metre * scale,
    y: height * (STAGE.horizon + (STAGE.floor - STAGE.horizon) * scale),
    scale,
    order: Math.round((z + 10) * 100),
  };
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}
