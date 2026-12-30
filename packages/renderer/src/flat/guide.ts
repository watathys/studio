// The planner's guide for a flat style: what they all share about acting and camera, and what is the style's own.
import type { Pace } from "@lore/shared";

export interface GuideParts {
  pace?: Pace;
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
  /** a peaceful style that changes place in fewer ways than the others: which, in words */
  changes?: string;
  /** what people can hold and do, for a style that can do more than the shared rig */
  hands?: readonly string[];
  light: readonly string[];
  text: readonly string[];
}

const HANDS = [
  "Held things go in `holds` (coffee_cup, bottle, bowl, phone, card, cash, marker) with pose `chest` or `present`.",
  "People do not sit or turn their backs. Voice-over is narration: mouths do not move.",
];
const ACTING = [
  "People never stand still. They walk, slide, drop, spring or spin on, hit the `pose`, keep playing it, jump or lean on the beat and change to a second pose before the shot ends. You choose the pose and the face; the rest happens by itself.",
  "Choose poses that are fun to watch move: `raise`, `wave`, `fists`, `point`, `shrug`, `present`. Keep `rest` for a beat of quiet.",
  "Strong faces bring marks with them: confetti for excited, joy and laugh, shock lines for surprised and shocked, sweat for worried, tears for sad, steam for angry, dots for thinking. Use a strong face in most shots.",
];
const CALM_ACTING = [
  "People move all the time, but softly: they are there already or stroll in, settle into the `pose`, breathe and sway, and ease into a second pose once in a longer shot. Nobody jumps, drops in or spins. You choose the pose and the face; the rest happens by itself.",
  "Choose easy poses: `open`, `present`, `chest`, `chin`, `wave`, `hips`, `rest`. Save `raise` and `fists` for one happy moment.",
  "Choose warm, quiet faces: happy, proud, amused, thinking, worried, sad. They bring slow sparkles, dots or a tear. Use shocked, angry or laugh once at most.",
];
const CALM_CAMERA = (g: GuideParts): string[] => [
  `This is a peaceful style. Every shot has one named move, never the same twice in a row, and all of them are slow and even. Intensity ${g.intensity}.`,
  "Nothing snaps, shakes or tilts, and nothing creeps in: a closer view is always a quiet cut. A longer shot makes one second look by itself, at a face or back out to everyone.",
  `Average shot length ${g.length}. Let a thought finish before you cut. Wide and medium are home; go close for the one thing that matters.`,
  `Stay in a place for two or three shots with \`match\`, then move on. A new place arrives softly, by ${g.changes ?? `a dissolve, a page sliding over, a curtain parting, a slow wipe, or ${g.own}`}; they take turns by themselves. Never set \`whip\`.`,
  "Peaceful is not empty: the first shot still has to be the most beautiful picture, with somebody in it and something to wonder about.",
];
const list = (items: readonly string[]): string => items.map((s) => `- ${s}`).join("\n");

export const flatGuide = (g: GuideParts): string => `# ${g.name}

${g.intro}

## Casting and acting
${list([...g.casting, ...(g.pace === "calm" ? CALM_ACTING : ACTING), ...(g.hands ?? HANDS)])}
${g.places ? `\n## Places\n${list(g.places)}\n` : ""}
## Camera and transitions
${list(g.pace === "calm" ? CALM_CAMERA(g) : [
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
