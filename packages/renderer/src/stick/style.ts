// What the planner and the hit map need to know about stick figure. No drawing code.
import { flatCatalog } from "../flat/catalog";
import { flatGuide } from "../flat/guide";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";

export const STYLE: FlatStyle = {
  slug: "stick-figure", sets: setsById(SETS), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 700,
  softChanges: ["cut", "dissolve", "slide", "curtain", "wipe", "rise"], // its own change is too loud for a calm topic
};
export const CATALOG = flatCatalog(SETS, CAST);

export const GUIDE_MD = flatGuide({
  name: "Stick figure",
  intro: "A pen doodle that came alive: round heads, one thick black line for a body, cream paper, hatching for shade, and red for the one thing that matters. Rooms scribble themselves in as you arrive. Clear, quick and funny. Great for how-tos, explainers, myths, numbers and dry jokes.",
  casting: [
    "One or two people per shot, three at most. Background people go in `crowd`; they wear no red.",
    "Red is the pointer. In a shot with two people, give the story to the one in red (you, customer, shopkeeper, student) and the other role to somebody in white (maker, boss, doctor).",
    "Bodies are so simple that the pose is the whole joke: pick the biggest one that fits the line.",
  ],
  intensity: "0.4 to 0.8", length: "1.1 to 1.8 s", own: "a fat pen that scribbles the old page out and leaves the new one",
  light: ["`day` is black on cream paper and is home. `golden` is a warmer page. `dusk` and `night` turn the page dark and the pen white, like chalk: use it for a problem, a secret or a turn of the story."],
  text: [
    "Words are half of this style. A `sign` is written on the set's own board; `idea_wall` has the biggest one. Use framing `insert` to fill the frame with it.",
    "Numbered steps read very well: one sign per step (\"1. ASK\", \"2. SEND\").",
    "A `title` is big pen lettering at the top; a `label` hangs a small note over the main person.",
  ],
});
