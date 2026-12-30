// What the planner and the hit map need to know about retro anime. No drawing code.
import { flatCatalog } from "../flat/catalog";
import { flatGuide } from "../flat/guide";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";

export const STYLE: FlatStyle = {
  slug: "retro-anime", sets: setsById(SETS), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 720,
  softChanges: ["cut", "dissolve", "slide", "curtain", "wipe", "rise"], // its own change is too loud for a calm topic
};
export const CATALOG = flatCatalog(SETS, CAST);

export const GUIDE_MD = flatGuide({
  name: "Retro anime",
  intro: "An 80s TV anime taped off the air: hard two-tone shading, big shining eyes, airbrushed skies with a striped sunset, neon, speed lines and a little tape noise. Dramatic, cool and nostalgic. Great for a comeback, a rivalry, a launch, technology, sport, ambition and big feelings about small things.",
  casting: [
    "One or two people per shot, three at most. Background people go in `crowd`.",
    "Faces carry this style: use framing `close` at least twice, on the strongest lines, with a strong face.",
    "Cast by hair: hero (navy) against idol (pink), pilot (teal) against rival (silver).",
    "Play small things as an epic. An unanswered text can be a duel at sunset.",
  ],
  intensity: "0.6 to 0.9", length: "1 to 1.7 s", own: "an impact flash, black ink on white for a blink, then the next place",
  light: ["`golden` and `dusk` are home: pink and violet skies and a striped sun. `night` is navy with neon, for trouble or cool. `day` is a clear blue summer. Change the light when the story turns."],
  text: [
    "A `sign` is on the set's own board in heavy letters: a price, a number, a step.",
    "A `title` is a big slanted opening-credits logo; use one for the hook or the last line, one to four words.",
    "A `label` hangs a small name plate over the main person, like a character card.",
  ],
});
