// What the planner and the hit map need to know about light painting. No drawing code.
import { flatCatalog } from "../flat/catalog";
import { flatGuide } from "../flat/guide";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";

export const STYLE: FlatStyle = {
  slug: "light-painting", sets: setsById(SETS), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 690,
  softChanges: ["signature", "dissolve", "wipe", "rise"], // no sliding pages or curtains: there is nothing solid here
};
export const CATALOG = flatCatalog(SETS, CAST, "calm");

export const GUIDE_MD = flatGuide({
  pace: "calm",
  name: "Light painting",
  intro: "Long-exposure light painting: people and places drawn only with glowing threads of light over dark water. Warm gold figures, cool teal rooms, black in between. Quiet, magical and a little solemn. Great for ideas, technology, science, sleep, health, meditation, big questions and brands that want to feel calm and premium.",
  casting: [
    "One or two people per shot, never more. Background people go in `crowd`; they are faint blue outlines.",
    "Cast people whose light differs: dreamer (gold) with wanderer (rose), maker (coral) with keeper (teal).",
    "The dark is part of the picture: one glowing person with space around them is the strongest shot there is.",
  ],
  places: ["`park` and `street` have the open sky and its slow turning lights: open or end on one of them.", "`stage` and `idea_wall` are the clearest places for words."],
  intensity: "0.2 to 0.4", length: "2.2 to 3 s", own: "a wave of light that crosses the frame and leaves the next place behind it",
  changes: "a wave of light that crosses the frame, a dissolve, a slow wipe or a rise",
  light: ["The light is the colour of the glow on the horizon: `day` is teal, `golden` is amber, `dusk` is rose and violet, `night` is deep blue. Move from night to golden as the story finds its answer."],
  text: [
    "A `sign` glows on the set's own board; keep it to four words or fewer. `idea_wall` has the biggest board.",
    "A `title` is large glowing lettering at the top; a `label` hangs a small tag over the main person.",
  ],
});
