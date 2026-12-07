// Poses (gesture + side + amplitude) and faces (expression presets). The ids and descriptions are the shared vocabulary
// seed in @lore/shared (LANTERN_PRO_POSES / LANTERN_PRO_FACES), mapped here onto what perform.ts and puppet.ts draw.
import { LANTERN_PRO_FACES, LANTERN_PRO_POSES } from "@lore/shared";
import type { GestName } from "../engine/perform";
import type { ExprName } from "../engine/puppet";
import type { FaceDef, PoseDef } from "./types";

/** one-sided gestures use the screen-right arm unless the cast member stands on the right of the frame */
const SIDE: Partial<Record<GestName, -1 | 1>> = { point: 1, raise: 1, chest: 1, wave: 1, present: 1 };
const AMP: Partial<Record<GestName, number>> = { open: 0.9, present: 1.0, shrug: 1.0, wave: 1.0 };

export const POSES: PoseDef[] = LANTERN_PRO_POSES.map((e) => {
  const gesture = e.id as GestName;
  const side = SIDE[gesture];
  return { id: e.id, description: e.description, gesture, ...(side ? { side } : {}), amp: AMP[gesture] ?? 1 };
});

export const FACES: FaceDef[] = LANTERN_PRO_FACES.map((e) => ({ id: e.id, description: e.description, expr: e.id as ExprName }));

export const POSE_BY_ID: Record<string, PoseDef> = Object.fromEntries(POSES.map((p) => [p.id, p]));
export const FACE_BY_ID: Record<string, FaceDef> = Object.fromEntries(FACES.map((f) => [f.id, f]));
