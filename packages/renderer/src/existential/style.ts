// What the planner and the hit map need to know about existential: its own places, the shared rooms it darkens, its
// people. No drawing code.
import { flatCatalog } from "../flat/catalog";
import { flatGuide } from "../flat/guide";
import type { FlatStyle } from "../flat/plan";
import { SETS, setsById, type FlatSet } from "../flat/sets";
import { STUDY_PROPS } from "../flat/props";
import { CAST, EXTRAS } from "./cast";
import { SCENES } from "./scenes";

const own = (id: string, description: string, o: Pick<FlatSet, "outdoor" | "floorY" | "feetY" | "board" | "lamps">): FlatSet => ({ id, description, bg: [], back: [], mid: [], x: [170, 910], ...o });

/** Places drawn in light alone. Their signs hang in the air as glowing words. */
export const OWN_SETS: readonly FlatSet[] = [
  own("spotlight", "An empty dark room with one spotlight from above. The home of this style: a person and a thought. Sign: glowing words in the dark.", { outdoor: false, floorY: 1360, feetY: 1400, board: { x: 160, y: 400, w: 760, h: 270, layer: "back" }, lamps: [] }),
  own("dusk_field", "A wide grass field under an orange sky with a low sun; at night, stars and a moon. Hope, time passing, endings. Sign: glowing words in the sky.", { outdoor: true, floorY: 1286, feetY: 1410, board: { x: 160, y: 380, w: 760, h: 220, layer: "back" }, lamps: [] }),
  own("night_street", "A pavement under one street lamp with a lit city behind. Walking home, the world outside. Sign: glowing words in the sky.", { outdoor: true, floorY: 1300, feetY: 1405, board: { x: 160, y: 330, w: 760, h: 190, layer: "back" }, lamps: [{ x: 800, y: 630, r: 420, always: true }] }),
  own("night_grid", "A deep-blue chart wall: big glowing words over one glowing line. The line climbs in day and golden light and falls in dusk and night light. Numbers, steps, growth, loss. Sign: the big words.", { outdoor: false, floorY: 1380, feetY: 1410, board: { x: 130, y: 360, w: 820, h: 300, layer: "back" }, lamps: [] }),
  own("tally_wall", "A dark wall of cards that counts for you: the sign \"6 OUT OF 10\" lights six of ten; \"2 OR 3 OUT OF 10\" lights two and half-lights a third. For any score or share. Always needs such a sign.", { outdoor: false, floorY: 1360, feetY: 1410, board: { x: 180, y: 330, w: 720, h: 430, layer: "back" }, lamps: [] }),
  { ...own("mind", "Inside a giant head that fills the frame (cast the_one, alone): thoughts are cards round a glowing brain. `day`: learning, they fly in. `dusk`: overload, they push each other out. `night`: asleep, all settles. `golden`: awake, in order.", { outdoor: false, floorY: 1360, feetY: 1400, lamps: [] }), posture: "bust", head: { x: 540, y: 900, h: 3060 } },
];
const ROOMS = ["office", "shop", "cafe", "living_room", "workshop"];
const ALL = [...OWN_SETS, ...SCENES, ...SETS.filter((s) => ROOMS.includes(s.id))];

export const STYLE: FlatStyle = {
  slug: "existential", sets: setsById(ALL), heights: Object.fromEntries(CAST.map((c) => [c.id, c.height])), extras: EXTRAS.length, personPx: 590, hold: [20, 41],
  softChanges: ["dissolve", "signature", "cut"],
};
export const CATALOG = flatCatalog(ALL, CAST, "calm", STUDY_PROPS);

export const GUIDE_MD = flatGuide({
  pace: "calm",
  name: "Existential",
  intro: "Small black figures with round heads, alone in a big dark frame with one soft light. Dust drifts, words glow. Quiet, thoughtful and a little funny. Great for \"what if\" questions, hard truths, psychology, studying and sleep, money and time, and for a founder's honest moment.",
  casting: [
    "One person per shot is the rule; two when the line is about both (two scientists, two volunteers). The empty space round them is part of the picture, so leave it empty in the places drawn in light: one prop is plenty, and use `crowd` only when the line is about other people.",
    "Let one figure carry the whole video (the_one by default) and bring others in only when the story needs them.",
    "Faces are two eyes and a mouth, so choose plain ones: neutral, thinking, happy, worried, sad. A tiny change of expression is enough.",
  ],
  places: [
    "The place is where the line really happens, and it is the first thing to decide for every shot. Studying, homework, exams, late work: `study_desk`. Scientists, studies, a university: `research_lab`, with lab_man and lab_woman. People being tested or learning a list: `memory_test`. Sleep, night, lying awake: `bedroom`. Research, history, reading: `library`. What happens in the brain, remembering, forgetting: `mind`. Scores and shares: `tally_wall`.",
    "`spotlight` is only for a thought with no place of its own, twice in a video at most. Never put scientists, students or sleepers in `office`, `living_room` or `spotlight`.",
    "Four to six places in the whole video, each one right for its line. Come back to a place the viewer knows when the story does.",
    "The windows and the clock in `study_desk` and `bedroom` follow the light: `night` is a moon and three o'clock, `golden` is seven in the morning.",
    "`study_desk`, `memory_test`, `library` and `research_lab` already have full desks: people sit (or stand, in the lab) behind them. Add no `props` there unless the line names one; give the person something to hold instead.",
    "`dusk_field` is hope and time passing, `night_street` the world outside.",
    "`night_grid` draws one glowing line: it climbs in `day` and `golden`, falls in `dusk` and `night`. Match it to what is said. It shows a direction, never real figures.",
    "The rooms (office, shop, cafe, living_room, workshop) are dark versions with their lamps on.",
  ],
  hands: [
    "What they hold is what the line is about: open_book or sheet for studying and reading, clipboard or flask for scientists, flash_card for testing yourself, pencil for writing. phone, coffee_cup, card, cash and the rest only when the line is about them. Held things go in `holds` with pose `chest` or `present`.",
    "At a desk, `rest` means both hands on the desk, reading; `chin` is thinking it over. In bed the pose does not matter and only one person can lie down.",
    "People do not turn their backs. Voice-over is narration: mouths do not move.",
  ],
  intensity: "0.2 to 0.4", length: "2.2 to 3 s", own: "the lights going slowly down and coming up somewhere else",
  changes: "a dissolve, a plain cut, or the lights going slowly down and coming up somewhere else",
  light: ["`night` and `dusk` are home. `golden` is warm, `day` is the lightest it gets. The frame is always dark at the edges. Keep one light for a whole thought."],
  text: [
    "A `sign` is glowing words in the place itself, and a `title` glows above it, one to three words (\"DAY 3\"). Never both in one shot, and words in a third of the shots at most: the captions already say the line.",
    "A `label` is a small name above the head.",
    "The camera holds back while there are words to read, so give a sign framing `wide` or `insert`.",
  ],
});
