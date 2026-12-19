// What the planner and the hit map need to know about paper pop-up. No drawing code.
import { flatCatalog } from "../flat/catalog";
import { flatGuide } from "../flat/guide";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";

export const STYLE: FlatStyle = {
  slug: "paper-pop-up", sets: setsById(SETS), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 690,
};
export const CATALOG = flatCatalog(SETS, CAST);

export const GUIDE_MD = flatGuide({
  name: "Paper pop-up",
  intro: "A pop-up book filmed in stop motion: everything is cut from bright craft paper with a white edge and a real shadow, and the furniture folds up out of the page as you arrive. Friendly, handmade and full of colour. Great for kind stories, launches, how-tos, families, schools, food and anything that should feel made with care.",
  casting: [
    "One or two people per shot, three at most. Background people go in `crowd`; they are cut from paler paper.",
    "Cast people whose papers differ: explorer (yellow) with inventor (purple), neighbour (red) with shopkeeper (blue and pink).",
  ],
  intensity: "0.4 to 0.8", length: "1.2 to 1.9 s", own: "the page of the book turning over",
  light: ["`day` is this style's home: clean, bright paper. `golden` warms it, `dusk` goes violet and `night` deep blue with glowing paper lamps. Change the light when the mood changes."],
  text: [
    "A `sign` is cut-out letters on the set's own board: a price, a number, a step, a short phrase. `idea_wall` has the biggest one. Use framing `insert` to fill the frame with it.",
    "A `title` is big cut-out lettering at the top; a `label` is a paper tag over the main person.",
  ],
});
