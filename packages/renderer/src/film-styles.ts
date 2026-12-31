// Styles that exist only as films built in code (packages/film-kit/looks): this renderer has no drawing code for them and no
// shot list is ever planned in them, so their catalog is empty. The guide tells the script writer what the style is good at.
import { StylePackDataSchema, type StyleCatalog } from "@lore/shared";
import type { FirstPartyStyle } from "./style-data";

const NOTHING_TO_PLAN: StyleCatalog = { sets: [], lights: [], characters: [], poses: [], faces: [], props: [], crowds: [], cameraMoves: [] };

const COLLAGE_GUIDE = `# Collage

An explainer made on a desk: old photographs cut out with scissors, torn sheets, maps, newspapers and big numbers, marked with a red pencil and a yellow marker, and a camera that glides over all of it.

Great for how something works, where something comes from, history, money, places, numbers, myths and facts, and brands that want to look clever and well informed.

What a script needs in this style:
- Every sentence names something that can be shown as evidence: a place on a map, a year, an amount, a headline, a thing, a building, a person who reacts.
- One surprising fact early, then what caused it, then what it means for the viewer.
- Numbers are said the way they are written large on the desk: one at a time.
- Lively, short sentences. A question that the next picture answers.
`;

const DIORAMA_GUIDE = `# Paper diorama

A model landscape made of paper, filmed from above: deep woods, cottages with red roofs, deer in the grass, small round people in folded coats. The seasons pass over the land while the story is told, in one long flight without a cut.

Great for true stories, history, places, how something began or changed over the years, nature, family, food and where it comes from, and brands with a story of their own.

What a script needs in this style:
- A place, and people in it who want something. Say where we are early.
- Time that passes: a winter, ten years, one morning. The turn of the story falls together with it.
- Things that can stand up or come down in the land: a house, a fence, a shop, a sign, a tower, a crowd of deer.
- Calm, warm sentences that leave room to look. One surprise, and an ending where somebody does something small and kind.
`;

export const FILM_STYLE_DATA: readonly FirstPartyStyle[] = [
  { name: "Collage", ...StylePackDataSchema.parse({ slug: "collage", kind: "2d", catalog: NOTHING_TO_PLAN, guideMd: COLLAGE_GUIDE, referenceFrames: [] }) },
  { name: "Paper diorama", ...StylePackDataSchema.parse({ slug: "paper-diorama", kind: "3d", catalog: NOTHING_TO_PLAN, guideMd: DIORAMA_GUIDE, referenceFrames: [] }) },
];
