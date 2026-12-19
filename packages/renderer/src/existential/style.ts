// What the planner and the hit map need to know about existential: its four own places, the shared rooms it darkens, its
// people. No drawing code.
import { flatCatalog } from "../flat/catalog";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById, type FlatSet } from "../flat/sets";
import { CAST, EXTRAS } from "./cast";

const own = (id: string, description: string, o: Pick<FlatSet, "outdoor" | "floorY" | "feetY" | "board" | "lamps">): FlatSet => ({ id, description, bg: [], back: [], mid: [], x: [170, 910], ...o });

/** Places drawn in light alone. Their signs hang in the air as glowing words. */
export const OWN_SETS: readonly FlatSet[] = [
  own("spotlight", "An empty dark room with one spotlight from above. The home of this style: a person and a thought. Sign: glowing words in the dark.", { outdoor: false, floorY: 1360, feetY: 1400, board: { x: 160, y: 400, w: 760, h: 270, layer: "back" }, lamps: [] }),
  own("dusk_field", "A wide grass field under an orange sky with a low sun; at night, stars and a moon. Hope, time passing, endings. Sign: glowing words in the sky.", { outdoor: true, floorY: 1286, feetY: 1410, board: { x: 160, y: 380, w: 760, h: 220, layer: "back" }, lamps: [] }),
  own("night_street", "A pavement under one street lamp with a lit city behind. Walking home, the world outside. Sign: glowing words in the sky.", { outdoor: true, floorY: 1300, feetY: 1405, board: { x: 160, y: 330, w: 760, h: 190, layer: "back" }, lamps: [{ x: 800, y: 630, r: 420, always: true }] }),
  own("night_grid", "A deep-blue chart wall: big glowing words over one glowing line. The line climbs in day and golden light and falls in dusk and night light. Numbers, steps, growth, loss. Sign: the big words.", { outdoor: false, floorY: 1380, feetY: 1410, board: { x: 130, y: 360, w: 820, h: 300, layer: "back" }, lamps: [] }),
];
const ROOMS = ["office", "shop", "cafe", "living_room", "workshop"];
const ALL = [...OWN_SETS, ...SETS.filter((s) => ROOMS.includes(s.id))];

export const STYLE: FlatStyle = {
  slug: "existential", sets: setsById(ALL), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 590, hold: [20, 41],
};
export const CATALOG = flatCatalog(ALL, CAST);

export const GUIDE_MD = `# Existential

Small black figures with round heads, alone in a big dark frame with one soft light. Dust drifts, words glow. Quiet, thoughtful and a little funny. Great for "what if" questions, hard truths, psychology, money and time, and for a founder's honest moment.

## Casting and acting
- One person per shot is the rule; two at most. The empty space round them is part of the picture.
- Let one figure carry the whole video (the_one by default) and bring others in only when the story needs them.
- Faces are two eyes and a mouth, so choose plain, strong ones: neutral, happy, worried, shocked, sad, laugh. Cut to \`close\` for the turn of the story: a huge black head with a tiny expression.
- People never stand still. They walk, slide, drop, spring or spin on, hit the \`pose\`, keep playing it, jump or lean on the beat and change to a second pose before the shot ends. You choose the pose and the face; the rest happens by itself.
- Choose poses that are fun to watch move: \`raise\`, \`wave\`, \`fists\`, \`point\`, \`shrug\`, \`present\`. Keep \`rest\` for a beat of quiet.
- Strong faces bring marks with them: confetti for excited, joy and laugh, shock lines for surprised and shocked, sweat for worried, tears for sad, steam for angry, dots for thinking. Use a strong face in most shots.
- Held things go in \`holds\` (coffee_cup, bottle, bowl, phone, card, cash, marker) with pose \`chest\` or \`present\`.
- Voice-over is narration: mouths do not move.

## Places
- Start in \`spotlight\`. Use \`dusk_field\` for hope and time passing, \`night_street\` for the world outside, \`night_grid\` for numbers.
- \`night_grid\` draws one glowing line: it climbs in \`day\` and \`golden\`, falls in \`dusk\` and \`night\`. Match it to what is said. It shows a direction, never real figures.
- The rooms (office, shop, cafe, living_room, workshop) are dark versions with their lamps on.

## Camera and transitions
- Every shot has one named move, never the same twice in a row, and use at least five different ones in a short. Intensity 0.3 to 0.6.
- Moves are fast and land hard; nothing creeps in slowly. In any shot longer than about a second the view also jumps by itself to a face, a thing in the hand or the whole place.
- Change the framing on every cut: wide, medium, close, insert. Average shot length 1.4 to 2.1 s. Viewers decide in two seconds, so the first shot has to be the strongest picture.
- Change the place often: every change of place gets its own transition, chosen so that none repeats until the others have been used (whips, a slammed card, a torn picture, blinds, a fall, an iris, a spin, coloured bars, through the phone somebody holds, and the lights stuttering out and on again). Set \`whip\` for a whip pan, \`match\` to fly on inside the same place.

## Text
- A \`title\` slams in letter by letter, one to three words ("DAY 3"). A \`sign\` is glowing words in the place itself. A \`label\` is a small name above the head. Do not use a title and a sign in the same shot.
- Captions are big round capitals at 79 % of the frame height, the spoken word in gold. Keep the action above them.

## Light
- \`night\` and \`dusk\` are home. \`golden\` is warm, \`day\` is the lightest it gets. The frame is always dark at the edges.
`;
