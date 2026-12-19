// The planner's guide for a flat style: what they all share about acting and camera, and what is the style's own.
export interface GuideParts {
  name: string;
  /** what it looks like and what it is good for */
  intro: string;
  casting: readonly string[];
  places?: readonly string[];
  /** camera intensity and average shot length */
  intensity: string;
  length: string;
  /** its own transition, in words */
  own: string;
  light: readonly string[];
  text: readonly string[];
}

const ACTING = [
  "People never stand still. They walk, slide, drop, spring or spin on, hit the `pose`, keep playing it, jump or lean on the beat and change to a second pose before the shot ends. You choose the pose and the face; the rest happens by itself.",
  "Choose poses that are fun to watch move: `raise`, `wave`, `fists`, `point`, `shrug`, `present`. Keep `rest` for a beat of quiet.",
  "Strong faces bring marks with them: confetti for excited, joy and laugh, shock lines for surprised and shocked, sweat for worried, tears for sad, steam for angry, dots for thinking. Use a strong face in most shots.",
  "Held things go in `holds` (coffee_cup, bottle, bowl, phone, card, cash, marker) with pose `chest` or `present`.",
  "People do not sit or turn their backs. Voice-over is narration: mouths do not move.",
];
const list = (items: readonly string[]): string => items.map((s) => `- ${s}`).join("\n");

export const flatGuide = (g: GuideParts): string => `# ${g.name}

${g.intro}

## Casting and acting
${list([...g.casting, ...ACTING])}
${g.places ? `\n## Places\n${list(g.places)}\n` : ""}
## Camera and transitions
${list([
    `Every shot has one named move, never the same twice in a row, and use at least five different ones in a short. Intensity ${g.intensity}.`,
    "Moves are fast and land hard; nothing creeps in slowly. In any shot longer than about a second the view also jumps by itself to a face, a thing in the hand or the whole place.",
    `Change the framing on every cut: wide, medium, close, insert. Average shot length ${g.length}. Viewers decide in two seconds, so the first shot has to be the strongest picture.`,
    `Change the place often: every change of place gets its own transition, chosen so that none repeats until the others have been used (whips, a slammed card, a torn picture, blinds, a fall, an iris, a spin, coloured bars, through the phone somebody holds, and ${g.own}). Set \`whip\` for a whip pan, \`match\` to fly on inside the same place.`,
  ])}

## Light
${list(g.light)}

## Text
${list([...g.text, "Captions sit at 79 % of the frame height: keep the action above them."])}
`;
