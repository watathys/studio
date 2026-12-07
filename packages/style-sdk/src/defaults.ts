import { LANTERN_PRO_CAMERA_MOVES, LANTERN_PRO_FACES, LANTERN_PRO_LIGHTS, type CatalogEntry } from "@lore/shared";
import type { LightDef } from "./types";

/** Poses a character can be asked to hold. See `poseParams` for numbers to draw them with. */
export const DEFAULT_POSES: CatalogEntry[] = [
  { id: "rest", description: "Arms hang relaxed at the sides; the default listening stance." },
  { id: "open", description: "One hand open out to the side, as if explaining." },
  { id: "point", description: "One arm extended, pointing at something." },
  { id: "raise", description: "One arm raised beside the head: calling, cheering or asking." },
  { id: "shrug", description: "Both shoulders up, hands open; no idea." },
  { id: "chin", description: "Hand to the chin; thinking." },
  { id: "chest", description: "Hand on the chest; sincerity or pride." },
  { id: "hips", description: "Hands on the hips; confident or impatient." },
  { id: "wave", description: "Hand up, waving a greeting." },
  { id: "present", description: "Arm out at chest height presenting an object; the best pose for holding something." },
  { id: "fists", description: "Both fists clenched in front; effort or determination." },
  { id: "cross", description: "Arms crossed over the chest; unimpressed or waiting." },
];

/** Faces: the same vocabulary as Lantern Pro, so planners write the same ids everywhere. See `faceParams`. */
export const DEFAULT_FACES: CatalogEntry[] = LANTERN_PRO_FACES;

export const DEFAULT_LIGHTS: LightDef[] = [
  { ...pick(LANTERN_PRO_LIGHTS, "day"), grade: { filter: "saturate(1.04) contrast(1.04)", tint: { color: "#fff3d6", opacity: 0.08, blend: "soft-light" }, vignette: 0.22 } },
  { ...pick(LANTERN_PRO_LIGHTS, "golden"), grade: { filter: "saturate(1.15) contrast(1.06)", tint: { color: "#ff9d3c", opacity: 0.2, blend: "soft-light" }, vignette: 0.3 } },
  { ...pick(LANTERN_PRO_LIGHTS, "dusk"), grade: { filter: "saturate(1.1) contrast(1.08) brightness(0.92)", tint: { color: "#3a4fa8", opacity: 0.26, blend: "multiply" }, vignette: 0.38 } },
  { ...pick(LANTERN_PRO_LIGHTS, "night"), grade: { filter: "saturate(1.05) contrast(1.12) brightness(0.8)", tint: { color: "#0e1a46", opacity: 0.4, blend: "multiply" }, vignette: 0.5 } },
];

/** The camera move ids every style gets. Their motion lives in camera.ts. */
export const DEFAULT_CAMERA_MOVES: CatalogEntry[] = LANTERN_PRO_CAMERA_MOVES;

function pick(entries: CatalogEntry[], id: string): CatalogEntry {
  const e = entries.find((x) => x.id === id);
  if (!e) throw new Error(`no default "${id}"`);
  return e;
}
