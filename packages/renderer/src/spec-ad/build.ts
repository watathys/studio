// What building a spec ad needs, without anything that draws.
import type { AdLook, AdMoment } from "@lore/shared";
import { adProblems } from "./check";
import { ICON_NAMES } from "./icons";
import { planSpecAd } from "./plan";

export { adProblems, ICON_NAMES, planSpecAd };
export { momentsOf } from "./plan";
export { cuesOf, timedMoments, type SoundCue } from "./timing";

/** What whoever designs or changes an ad has to know from the drawing side. */
export const AD_TOOLS = {
  icons: ICON_NAMES,
  problems: adProblems,
  build: ({ look, moments }: { look: AdLook; moments: readonly AdMoment[] }) => planSpecAd(look, moments),
};
