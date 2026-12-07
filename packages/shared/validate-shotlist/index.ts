import type { ShotList } from "../schemas/shotlist/shotlist";
import type { StyleCatalog } from "../schemas/stylepack";
import { checkCaptions } from "./captions";
import { checkCraft } from "./craft";
import { groupByPart } from "./helpers";
import { checkIds } from "./ids";
import { checkPacing } from "./pacing";
import { checkSequence } from "./sequence";
import { checkTiming } from "./timing";
import type { ShotListError } from "./types";

export type { ShotListError, ShotListRule } from "./types";
export { MAX_SHOT_SECONDS } from "./timing";
export { MAX_CLOSE_PERCENT } from "./sequence";
export * from "./pacing";
export { MAX_CAST, MAX_NORMAL_INTENSITY, MAX_BIG_MOMENTS, density, MIN_DENSITY } from "./craft";

/**
 * Checks a structurally valid ShotList (it already passed ShotListSchema)
 * against the style pack and the editing rules. Returns every problem found,
 * each written to be fed straight back to the planner. Empty = valid.
 */
export function validateShotList(list: ShotList, pack: { catalog: StyleCatalog }): ShotListError[] {
  const parts = groupByPart(list.shots);
  return [
    ...checkIds(list.shots, pack.catalog),
    ...checkTiming(list, parts),
    ...checkSequence(list.shots, parts),
    ...checkPacing(list, parts),
    ...checkCraft(list.shots, parts, pack.catalog),
    ...checkCaptions(list.captions),
  ];
}

/** Just the sentences, for prompts and logs. */
export const errorMessages = (errors: ShotListError[]): string[] => errors.map((e) => e.message);
