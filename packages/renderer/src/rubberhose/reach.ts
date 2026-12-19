// Where the shared gestures land on a rubber-hose body. The shared rig is a tall person; these are nearly half head, so
// shoulders and hips sit much lower and a raised hand has to go round a very big face. Pure data.
import type { Reach } from "../flat/act";
import { clamp, type Pt } from "../flat/geom";

export const SHOULDER = -268;
export const HIP = -176;
const RIG_SHOULDER = -378;

const hand = ([x, y]: Pt): Pt => {
  const above = RIG_SHOULDER - y;
  const low = clamp((y + 300) / 30) * clamp((x - 10) / 20); // hands on hips rest at the sides of a wide body, not in front
  const wide = x + Math.max(0, 74 - x) * low;
  const out = wide > 60 ? 60 + (wide - 60) * 1.1 : wide;
  return above > 0 ? [out + 34 * clamp(above / 110) * clamp(x / 90), SHOULDER - above * 1.4] : [out, SHOULDER - above * 0.86];
};
export const REACH: Reach = { hip: HIP, crouch: 0.7, hand };
