// What the planner and the hit map need to know about impasto. No drawing code.
import { flatCatalog } from "../flat/catalog";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";

export const STYLE: FlatStyle = {
  slug: "impasto", sets: setsById(SETS), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 690,
};
export const CATALOG = flatCatalog(SETS, CAST);

export const GUIDE_MD = `# Impasto

A living oil painting. Everything is laid on with a palette knife: thick ridged strokes, ochre and cobalt, warm lamps against violet shade. People are painted afresh as they move, so the paint is alive. Warm, human and a little nostalgic. Great for founder stories, customer stories, food, craft, places and anything with a feeling in it.

## Casting and acting
- One or two people per shot, three at most. Background people go in \`crowd\`; they wear dark coats so the cast stays the brightest thing in the frame.
- Cast people whose colours differ: red_coat with painter, young_man with adviser.
- People never stand still. They walk, slide, drop, spring or spin on, hit the \`pose\`, keep playing it, jump or lean on the beat and change to a second pose before the shot ends. You choose the pose and the face; the rest happens by itself.
- Choose poses that are fun to watch move: \`raise\`, \`wave\`, \`fists\`, \`point\`, \`shrug\`, \`present\`. Keep \`rest\` for a beat of quiet.
- Strong faces bring marks with them: confetti for excited, joy and laugh, shock lines for surprised and shocked, sweat for worried, tears for sad, steam for angry, dots for thinking. Use a strong face in most shots.
- Faces are small and simple. For an emotion that matters, cut to \`close\`.
- Held things go in \`holds\` (coffee_cup, bottle, bowl, phone, card, cash, marker) with pose \`chest\` or \`present\`.
- People do not sit or turn their backs. Voice-over is narration: mouths do not move.

## Camera and transitions
- Every shot has one named move, never the same twice in a row, and use at least five different ones in a short. Intensity 0.4 to 0.7.
- Moves are fast and land hard; nothing creeps in slowly. In any shot longer than about a second the view also jumps by itself to a face, a thing in the hand or the whole place.
- Change the framing on every cut: wide, medium, close, insert. Average shot length 1.3 to 2 s. Viewers decide in two seconds, so the first shot has to be the strongest picture.
- Change the place often: every change of place gets its own transition, chosen so that none repeats until the others have been used (whips, a slammed card, a torn picture, blinds, a fall, an iris, a spin, coloured bars, through the phone somebody holds, and the new place knifed over the old one in wet paint). Set \`whip\` for a whip pan, \`match\` to fly on inside the same place.

## Light
- Light is this style's main tool. \`dusk\` is its best look: an orange horizon, lit windows. \`golden\` is warm and hopeful, \`night\` is lonely or calm, \`day\` is plain.
- On the \`street\` at dusk or night it rains and the lamps shine on the wet road. Use it for a low point or a quiet moment.
- Move the light with the story: night for the problem, golden for the answer.

## Text
- A \`sign\` is painted on the set's own board; keep it to four words or fewer. Sets without a board show it as a card.
- A \`title\` is large lettering at the top; a \`label\` hangs a small tag over the main person.
- Captions sit at 79 % of the frame height: keep the action above it.
`;
