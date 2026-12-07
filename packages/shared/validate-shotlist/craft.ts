import type { Shot } from "../schemas/shotlist/shotlist";
import type { StyleCatalog } from "../schemas/stylepack";
import { consecutivePairs } from "./helpers";
import type { PartShots, ShotListError } from "./types";

/** Puppets per shot: one or two, three at most. */
export const MAX_CAST = 3;
/** 0.3-0.6 is the approved camera level; above it only for the single big moment of the short. */
export const MAX_NORMAL_INTENSITY = 0.6;
export const MAX_BIG_MOMENTS = 1;

/** How full a frame is: puppets, background crowd (counts double: it is many people), props and held objects. */
export const density = (s: Shot): number =>
  s.cast.length + (s.crowd ? 2 : 0) + (s.props?.length ?? 0) + s.cast.filter((c) => c.holds).length;

/** Wide and medium frames need 3, close frames 2. Inserts (a hero object) are exempt. */
export const MIN_DENSITY: Record<Shot["camera"]["framing"], number> = { wide: 3, medium: 3, close: 2, insert: 0 };

const isFlatLight = (id: string) => /(^|[-_])(noon|midday|flat)([-_]|$)/.test(id);
const isClose = (s: Shot) => s.camera.framing === "close" || s.camera.framing === "insert";

/** Rules about how a shot is built, from the skill's draft notes: density, light, cast, camera, transitions. */
export function checkCraft(shots: Shot[], parts: PartShots, catalog: StyleCatalog): ShotListError[] {
  const errors: ShotListError[] = [];

  for (const s of shots) {
    if (isFlatLight(s.light)) {
      errors.push({
        rule: "flat-light",
        shots: [s.id],
        message: `Shot ${s.id} (${s.part}) uses flat light "${s.light}". Light is warm and motivated; pick one of: ${catalog.lights.filter((l) => !isFlatLight(l.id)).map((l) => `"${l.id}"`).join(", ")}.`,
      });
    }

    const need = MIN_DENSITY[s.camera.framing];
    if (density(s) < need) {
      errors.push({
        rule: "empty-frame",
        shots: [s.id],
        message: `Shot ${s.id} (${s.part}) is too empty for a ${s.camera.framing} shot (density ${density(s)}, needs ${need}). Add background people (crowd), a foreground prop, or a second character. Crowd counts 2, each prop or held object 1, each character 1.`,
      });
    }

    if (s.cast.length > MAX_CAST) {
      errors.push({
        rule: "cast-size",
        shots: [s.id],
        message: `Shot ${s.id} (${s.part}) has ${s.cast.length} characters; the limit is ${MAX_CAST}. Background people go in "crowd", not "cast".`,
      });
    }
  }

  const big = shots.filter((s) => s.camera.intensity > MAX_NORMAL_INTENSITY);
  if (big.length > MAX_BIG_MOMENTS) {
    errors.push({
      rule: "camera-intensity",
      shots: big.map((s) => s.id),
      message: `${big.length} shots have camera intensity above ${MAX_NORMAL_INTENSITY} (${big.map((s) => s.id).join(", ")}). 0.3-0.6 is the approved level; keep above-0.6 for the single big moment of the whole short.`,
    });
  }

  for (const { prev, next, label } of consecutivePairs(parts)) {
    if (isClose(prev) && isClose(next)) {
      errors.push({
        rule: "close-run",
        shots: [prev.id, next.id],
        message: `Shots ${prev.id} and ${next.id} (${label}) are both close or insert framings, back to back. Never a run of close-ups: go wide or medium in between.`,
      });
    }
  }

  // Transitions are for shots inside one part (the first shot of a part ignores it).
  for (const list of parts.values()) {
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1]!;
      const next = list[i]!;
      if (next.transition === "whip" && next.set === prev.set) {
        errors.push({
          rule: "transition-mismatch",
          shots: [prev.id, next.id],
          message: `Shot ${next.id} uses a whip but stays in set "${next.set}". A whip is only for a change of place; use a cut, or "match" for one continuous move.`,
        });
      }
      if (next.transition === "match" && next.set !== prev.set) {
        errors.push({
          rule: "transition-mismatch",
          shots: [prev.id, next.id],
          message: `Shot ${next.id} uses "match" but changes set from "${prev.set}" to "${next.set}". "match" continues the camera inside one set; use a cut or whip for a new place.`,
        });
      }
    }
  }

  return errors;
}
