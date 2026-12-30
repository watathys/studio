// What the planner needs to know about paper pop-up. No drawing code.
import { LANTERN_PRO_FACES, LANTERN_PRO_POSES, type CatalogEntry, type StyleCatalog } from "@lore/shared";
import { CROWDS } from "../flat/props";
import { CAST, EXTRAS } from "./cast";
import { PLACES } from "./places";
import type { PaperPeople } from "./plan";
import { PROPS } from "./props";
import { SEASON_NOTES } from "./seasons";

export const SLUG = "paper-pop-up";
export const PEOPLE: PaperPeople = { heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length };

const entry = ({ id, description }: CatalogEntry): CatalogEntry => ({ id, description });

const CAMERA_MOVES: CatalogEntry[] = [
  { id: "push", description: "A slow, even drift closer; the everyday move." },
  { id: "punch_in", description: "Drifts, then glides clearly closer on a word; for the thing that matters." },
  { id: "pull_out", description: "Eases back to show more of the land; good for an ending or a new thought." },
  { id: "crane_down", description: "Starts looking down from high above and sinks to the people; good for arriving somewhere." },
  { id: "crane_up", description: "Rises slowly until the place looks like a map; hopeful, good for an ending." },
  { id: "tilt_reveal", description: "Looks at the sign or what is up high first, then slides down to the people." },
  { id: "orbit", description: "Circles slowly round the place; shows best that everything is really built." },
  { id: "track", description: "Glides sideways past the place." },
  { id: "swoop", description: "Comes down in a wide, soft curve; the most movement this style has." },
];

export const CATALOG: StyleCatalog = {
  sets: PLACES.map(entry),
  lights: Object.entries(SEASON_NOTES).map(([id, description]) => ({ id, description })),
  characters: CAST.map(entry),
  poses: LANTERN_PRO_POSES,
  faces: LANTERN_PRO_FACES,
  props: PROPS.map(entry),
  crowds: CROWDS.map(entry),
  cameraMoves: CAMERA_MOVES,
};

export const GUIDE_MD = `# Paper pop-up

A model world cut from card, filmed like a macro shot of a real diorama: a grass meadow seen from above, firs of folded skirts, red-roofed cottages, paper people with round heads, deer, torn-paper earth and real sun shadows. Places fold up out of the ground as the camera gets there, things fold away when the story is done with them, and seasons spread over the land. It is great for history, explainers, before-and-after, places, nature, communities and any story about something that changes.

## One long take
- This is a peaceful style, and it never cuts. Within the hook, and again within the body, the camera glides from shot to shot over one continuous land. A "shot" is one stop on that flight.
- Stay in a place for two or three shots, then go on to the next. Changing the place is a longer flight; staying is a short glide.
- Every shot has one named move, never the same twice in a row, and never the same framing twice in a row. Intensity 0.2 to 0.5. Set \`transition\` to \`match\` on every shot that stays in the place of the shot before it, and leave it out everywhere else.
- Average shot length 2.2 to 3 s. Arriving takes a second, so a new place needs at least 2 s.
- Use mostly \`wide\` and \`medium\`: the world around people is the attraction. Go \`close\` for a feeling and \`insert\` for a sign or a thing.

## Let things change
- The strongest tool of this style is a change in front of us. Keep the same \`set\` in the next shot and change what is in it: a prop you add pops up out of the ground, a prop you leave out folds away, a new person turns in, a new \`sign\` flips over.
- Keep a prop in every shot in which it should go on standing.
- A fence that falls, a watchtower that collapses storey by storey, a young_tree or a cottage that rises, a herd that arrives: one of these in every video, on the line the story turns on.
- Change the \`light\` inside a place and the season spreads over the land in patches. Winter to spring is a problem being solved; summer to autumn is time passing.

## Casting and acting
- One or two people per shot, three at most. Background people go in \`crowd\`. Shots with no people are welcome: a valley, a herd, a falling fence.
- Cast people whose coats differ: explorer (yellow) with inventor (purple), neighbour (red) with shopkeeper (blue).
- People are small puppets: they breathe, sway and ease into a second pose once in a longer shot. They never turn their backs, and sit or lie only in a place drawn for this video that says so; their mouths do not move: the voice-over is narration.
- Choose poses that read from afar: \`open\`, \`present\`, \`point\`, \`wave\`, \`raise\`, \`hips\`. Held things go in \`holds\` with pose \`chest\` or \`present\`.

## Light is the season
- \`day\` is high summer and this style's home. \`spring\` is fresh and hopeful, \`golden\` is autumn, \`dusk\` is bleak late autumn, \`winter\` is a bright snow day, \`night\` is a blue winter evening with lit windows.
- Small life comes by itself: leaves drift down in autumn, snow falls in winter, and a few birds cross the top of the picture when the snow goes and now and then in \`spring\` and \`day\`. Never ask for them.
- Give a video two seasons, three at most, and let the change mean something.

## Text
- A \`sign\` is painted on the place's own board; keep it to four words or fewer. \`idea_wall\` has the biggest board, \`map_table\` a small card on the map. \`valley\`, \`park\` and \`forest\` have none: there the sign hangs at the top of the picture.
- A \`title\` is large cream lettering at the top; a \`label\` is a paper tag over the main person. Use few of both: the world should carry the story.
- Captions sit at 79 % of the frame height: keep the action above them.
`;
