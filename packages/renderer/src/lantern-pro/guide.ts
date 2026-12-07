// Style rules for the planner (stored as style_versions.guide_md). Distilled from the engine's STYLE.md and from the
// notes the author wrote after each short ("Thys's calls"); only what a ShotList writer can act on.
export const GUIDE_MD = `# Lantern Pro

Lamp-lit 3D sets with painted, acting puppet characters. Warm, motivated light everywhere; the camera never stops drifting. Think a storybook diorama that talks.

## Casting and acting
- One or two puppets per shot (three at most). Crowds are background cards: use the \`crowd\` field for them, never the cast.
- Faces stay neutral or deadpan unless the line gives a reason. Listeners react to an EVENT, on the event: the shot after the punch word.
- Characters never freeze: even a held pose keeps breathing, blinking and swaying. Voice-over is narration, so on-screen characters act and react; their mouths do not move.
- Held objects go in \`holds\` and need a close-in pose: use \`present\`, \`open\` or \`rest\` while holding. A character holding a prop uses the other arm for a one-sided gesture.
- Puppets are front-facing cards. They stand; they do not sit, walk or turn their backs.

## Camera
- Every shot has ONE named move, and never the same move twice in a row. Intensity 0.3 to 0.6 is the approved level; 1.0 only for the single big moment of the short.
- Every cut changes the angle (the renderer alternates sides for you) AND the size: go wide -> medium -> close -> insert, not close -> close.
- Average shot length on narration is 1.3 to 2 s. Dialogue-style shots may hold 3 to 4 s while a character acts. Never hold one shot more than about 4 s: split it into cuts with an action.
- Hard cuts on line changes. Use \`whip\` only when the place changes. Use \`match\` to continue the same camera across a cut inside one set.
- A close shot of a face puts the face above the middle of the frame; captions live at 70 % of the frame height, so keep the action above it.
- Show the conflict of the hook in the hook itself, in one frame; do not explain it first.

## Staging
- Shoot a wall board (calendar, plaque, screen, menu) from in front, and keep people out of its way: the layout moves anyone who would block a board.
- Solid props never pass through each other: lift first, then move.
- To say a place, year or name, use a \`sign\` text (a board in the set) or a \`title\` (big text over the picture). A \`label\` hangs a small tag above the main character. Brands appear only as plain words in signs.
- Anything that has to be read (a screen, a number, a date) goes in its own close shot, big and held.

## Light
- Pick the light the story needs: night streets glow with practicals, interiors at dusk are warm, daytime is soft and shaded. Every set can be shot in every light; the set's own light (in its description) looks best.
`;
