// What the planner and the hit map need to know about woodblock. No drawing code.
import { flatCatalog } from "../flat/catalog";
import { flatGuide } from "../flat/guide";
import type { FlatStyle } from "../flat/plan";
import { setsById } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";
import { SETS } from "./sets";

export const STYLE: FlatStyle = {
  slug: "woodblock", sets: setsById(SETS), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 680,
};
export const CATALOG = flatCatalog(SETS, CAST);

export const GUIDE_MD = flatGuide({
  name: "Japanese woodblock",
  intro: "A Japanese woodblock print that moves: flat indigo, brick red and ochre on handmade paper, fine ink lines, colour fading softly up the sky, mist and petals drifting past. Calm pictures, quick camera. Great for wisdom, craft, patience, strategy, money lessons, and any modern story told as an old tale.",
  casting: [
    "One or two people per shot, three at most. Background people go in `crowd`, in quieter robes.",
    "Cast robes that differ: merchant (indigo) with painter (brick red), lady (pale blue) with magistrate (plum).",
    "Modern things are funny here and allowed: a merchant with a phone, a lady reading a text. Tell them straight-faced.",
  ],
  places: [
    "Modern places have an old twin: a shop is `market_shop`, an office `paper_room`, a home `family_room`, a cafe `tea_house`, the high street `lantern_street`, a screen or lesson `stage` or `scroll_wall`.",
    "Use `garden` or `rice_field` at least once: the open sky is the most beautiful thing in this style.",
  ],
  intensity: "0.4 to 0.7", length: "1.3 to 2 s", own: "ink that blooms across the paper and dries as the next place",
  light: ["`day` is pale paper and blue, `golden` has a red sun and a burning sky, `dusk` is plum, `night` is deep prussian blue with a moon and lit lanterns. Change the light when the story turns."],
  text: [
    "A `sign` is printed on the set's own scroll or board; keep it to four words or fewer. `scroll_wall` has the biggest one.",
    "A `title` is quiet serif lettering at the top, like the title of a print. A `label` hangs a small paper tag over the main person.",
    "Never write Japanese characters in signs, titles or labels.",
  ],
});
