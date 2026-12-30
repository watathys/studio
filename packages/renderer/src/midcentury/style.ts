// What the planner and the hit map need to know about mid-century. No drawing code.
import { flatCatalog } from "../flat/catalog";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";

export const STYLE: FlatStyle = {
  slug: "mid-century", sets: setsById(SETS), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 690,
  softChanges: ["cut", "dissolve", "slide", "curtain", "wipe", "rise"], // its own change is too loud for a calm topic
};
export const CATALOG = flatCatalog(SETS, CAST);

export const GUIDE_MD = `# Mid-century cartoon

A 1950s educational-film cartoon: flat print colours sitting slightly off a thin, broken ink line, on cream paper. Rooms are simple blocks of colour. People bounce from one strong pose to the next. Cheerful, clear and a little dry. Great for how-tos, explainers, tips and "here is how it works".

## Casting and acting
- One or two people per shot, three at most. Background people go in \`crowd\`, never the cast.
- People never stand still. They walk, slide, drop, spring or spin on, hit the \`pose\`, keep playing it, jump or lean on the beat and change to a second pose before the shot ends. You choose the pose and the face; the rest happens by itself.
- Choose poses that are fun to watch move: \`raise\`, \`wave\`, \`fists\`, \`point\`, \`shrug\`, \`present\`. Keep \`rest\` for a beat of quiet.
- Strong faces bring marks with them: confetti for excited, joy and laugh, shock lines for surprised and shocked, sweat for worried, tears for sad, steam for angry, dots for thinking. Use a strong face in most shots.
- Expressions are simple and big. Give the line's reaction to the listener, one shot after the punch word.
- Held things go in \`holds\` (coffee_cup, bottle, bowl, phone, card, cash, marker) with pose \`chest\` or \`present\`.
- People do not sit or turn their backs. Voice-over is narration: mouths do not move.

## Camera and transitions
- Every shot has one named move, never the same twice in a row, and use at least five different ones in a short. Intensity 0.4 to 0.8.
- Moves are fast and land hard; nothing creeps in slowly. In any shot longer than about a second the view also jumps by itself to a face, a thing in the hand or the whole place.
- Change the framing on every cut: wide, medium, close, insert. Average shot length 1.2 to 1.9 s. Viewers decide in two seconds, so the first shot has to be the strongest picture.
- Change the place often: every change of place gets its own transition, chosen so that none repeats until the others have been used (whips, a slammed card, a torn picture, blinds, a fall, an iris, a spin, coloured bars, through the phone somebody holds, and a starburst). Set \`whip\` for a whip pan, \`match\` to fly on inside the same place.

## Text
- A \`sign\` is printed on the set's own board: a price, a number, a step, a short phrase. \`idea_wall\` has the biggest one. Use framing \`insert\` to fill the frame with it. Sets without a board show it as a card.
- A \`title\` is big lettering at the top; a \`label\` hangs a small tag over the main person.
- Numbered steps read well: one sign per step ("1. ASK", "2. SEND").
- Captions sit at 79 % of the frame height: keep the action above it.

## Light
- \`day\` is this style's home: flat, bright print colour. \`golden\` warms it. \`dusk\` and \`night\` turn the colours blue and leave lamps and windows glowing; use them for a change of mood.
`;
