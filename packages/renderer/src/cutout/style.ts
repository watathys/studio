// What the planner and the hit map need to know about paper cutout. No drawing code.
import { flatCatalog } from "../flat/catalog";
import { flatGuide } from "../flat/guide";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";

export const STYLE: FlatStyle = {
  slug: "paper-cutout", sets: setsById(SETS), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 690,
  softChanges: ["signature", "cut", "rise", "signature", "slide"], // paper is moved by hand: it never fades
};
export const CATALOG = flatCatalog(SETS, CAST, "calm");

export const GUIDE_MD = flatGuide({
  pace: "calm",
  name: "Paper cutout",
  intro: "Handmade paper stop-motion: people and things clipped out of an old picture magazine, each with a white scissor edge and a soft shadow, laid on torn coloured paper and newsprint. It feels like a vintage documentary that somebody made at their desk. Great for explainers, history, how something works, true stories, myths and facts, and brands that want to look thoughtful and handmade.",
  casting: [
    "One or two people per shot, three at most. Background people go in `crowd`; they are printed in black and white.",
    "Cast people whose colours differ: editor (white and orange) with reporter (mustard), shopkeeper (blue) with neighbour (orange).",
    "Every line needs one thing you could cut out of paper: a person, an object, a building. Show that thing, large and whole.",
  ],
  places: ["`idea_wall` and `stage` are the clearest places for words.", "`park` and `street` have the open paper sky with birds: good for opening up after a room."],
  intensity: "0.3 to 0.5", length: "2 to 2.8 s", own: "a torn sheet of paper that is pulled across the frame, with the new place under it",
  changes: "a torn sheet of paper pulled across the frame, a page that slides or rises over the old one, or a quiet cut",
  light: ["`day` is clean print colour and the home of this style. `golden` is an old yellowed page, `dusk` is faded blue, `night` is dark blue paper with lamps left bright. Change the light when the story turns."],
  text: [
    "A `sign` is a headline in typewriter letters on the set's own board; keep it to four words or fewer.",
    "A `title` is one or two big words at the top; a `label` is a handwritten tag on mustard paper over the main person.",
    "The bottom of the frame is a torn strip of newsprint, under the captions: nothing important goes there.",
  ],
});
