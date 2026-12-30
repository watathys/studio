import { SPEC_AD_STYLE, type ShotList } from "@lore/shared";
import { SPEC_AD_FPS } from "./version";
// The timeline lives in @lore/shared so style packs built with @lore/style-sdk sequence shots exactly like the engine.
export { buildTimeline, captionsFor, placedShotAt, type PlacedShot, type Timeline } from "@lore/shared";

/** How many pictures are drawn for one frame of the shot list: two in a spec ad, one in every other video. */
export const picturesPerFrame = (list: Pick<ShotList, "style" | "fps">): number => (list.style === SPEC_AD_STYLE ? SPEC_AD_FPS / list.fps : 1);
