// What the planner and the hit map need to know about watercolour. No drawing code.
import { flatCatalog } from "../flat/catalog";
import { flatGuide } from "../flat/guide";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";

export const STYLE: FlatStyle = {
  slug: "watercolor", sets: setsById(SETS), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 680,
};
export const CATALOG = flatCatalog(SETS, CAST, "calm");

export const GUIDE_MD = flatGuide({
  pace: "calm",
  name: "Watercolor",
  intro: "A watercolour storybook: soft washes that pool at their edges, thin pencil lines, white paper showing through and paint that spreads wet into the page. Gentle, warm and honest. Great for personal stories, health, families, nature, food, travel and brands that want to feel calm and human.",
  casting: [
    "One or two people per shot, three at most. Background people go in `crowd`; they are only pale washes.",
    "Cast people whose colours differ: rose with wanderer (green), gardener (blue) with grocer (rust).",
    "It is quiet and unhurried: one small, true gesture says more than a big one.",
  ],
  intensity: "0.2 to 0.4", length: "2.2 to 3 s", own: "wet paint spreading over the page and becoming the next place",
  light: [
    "Light is the mood: `day` is fresh with lots of white paper, `golden` glows, `dusk` is violet and rose, `night` is deep blue with warm lamps.",
    "Move the light with the story: night for the problem, golden for the answer.",
  ],
  text: [
    "A `sign` is brushed on the set's own board; keep it to four words or fewer. `idea_wall` has the biggest board.",
    "A `title` is large brushed lettering at the top; a `label` hangs a small tag over the main person.",
  ],
});
