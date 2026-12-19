// What the planner and the hit map need to know about rubber hose. No drawing code.
import { flatCatalog } from "../flat/catalog";
import { flatGuide } from "../flat/guide";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";
import { REACH } from "./reach";

export const STYLE: FlatStyle = {
  slug: "rubber-hose", sets: setsById(SETS), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 640, reach: REACH, hold: [4, 28],
};
export const CATALOG = flatCatalog(SETS, CAST);

export const GUIDE_MD = flatGuide({
  name: "Rubber hose",
  intro: "A full-colour 1930s cartoon on old, grainy film: bright inked characters over watercolour backgrounds, with whites that glow and a soft haze. People with things for heads (a coin, an apple, a light bulb), white gloves, bendy limbs and big pie-cut eyes, always bobbing to a beat. Cheerful, cheeky and musical. Great for funny stories, quick tips, before and after, and making a dry subject fun.",
  casting: [
    "One or two people per shot, three at most. Background people go in `crowd`, never the cast.",
    "Cast by what the head says: penny for money and for 'you', bulb_maker for ideas, clock_doctor for time and know-how, pencil_clerk for rules, moneybag_boss for big money.",
    "Play it big. `fists`, `raise`, `shocked`, `laugh` and `angry` are home here; a small face is wasted. They look cute when sad, so a setback can be played for a smile.",
    "Placed props (crate, parcel, cash_stack, potted_plant) get faces of their own and join in. Use one where you can.",
  ],
  intensity: "0.5 to 0.9", length: "1.1 to 1.8 s", own: "an iris with a red rim that snaps shut on a face and opens on the next place",
  light: ["`day` is bright and sunny, `golden` a warm orange, `dusk` purple, `night` a deep storybook blue with glowing lamps. The people stay bright in all of them; change the light when the mood changes."],
  text: [
    "A `title` is a fat 1930s title card; use one for the hook or the last line, one to four words.",
    "A `sign` is on the set's own board: a price, a number, a step. Use framing `insert` to fill the frame with it.",
    "A `label` hangs a small card over the main person.",
  ],
});
