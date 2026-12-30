// What the planner and the hit map need to know about folk art. No drawing code.
import { flatCatalog } from "../flat/catalog";
import { flatGuide } from "../flat/guide";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";

export const STYLE: FlatStyle = {
  slug: "folk-art", sets: setsById(SETS), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 690,
};
export const CATALOG = flatCatalog(SETS, CAST);

export const GUIDE_MD = flatGuide({
  name: "Folk art",
  intro: "Painted Slavic and Scandinavian folk ornament come to life: crimson, marigold and turquoise gouache on dark ground, embroidered clothes, painted furniture, and flowers that grow in from the corners of the frame. Warm, festive and handmade. Great for food, craft, family businesses, traditions, holidays, community and any story told like a village tale.",
  casting: [
    "One or two people per shot, three at most. Background people go in `crowd`, in quieter clothes.",
    "Cast people whose colours differ: weaver (marigold) with innkeeper (turquoise), dancer (pink) with landlord (navy).",
    "Modern things are charming here: a weaver with a phone, a shepherd paying by card. Tell them straight-faced.",
  ],
  intensity: "0.4 to 0.7", length: "1.3 to 2 s", own: "a blossom that opens over the old place with the new one inside it",
  light: ["`day` is crimson and teal, `golden` burns orange, `dusk` is plum and rose, `night` is ink blue with glowing lamps. Change the light when the story turns."],
  text: [
    "A `sign` is painted in cream on the set's own dark board; keep it to four words or fewer. `idea_wall` has the biggest one.",
    "A `title` is large painted lettering at the top; a `label` hangs a small tag over the main person.",
    "The corners of the frame belong to the flowers: keep the action in the middle.",
  ],
});
