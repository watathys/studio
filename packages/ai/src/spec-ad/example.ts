// A finished spec ad, for Junbi (junbi.study), in the dark. The designer reads it to see the product at work with hardly a
// word next to it. The tests draw on it.
import type { AdElement, AdLook, AdMoment } from "@lore/shared";

const [INK, NIGHT, CARD, EDGE, WHITE, MIST, TEAL, VIOLET] = ["#0b0d12", "#07080c", "#171a22", "#2b303c", "#ffffff", "#9aa1b0", "#1bd2a7", "#7b4dff"] as const;
const DARK: AdMoment["bg"] = [NIGHT, "#10131b"];
const J = "M661 284H627C593 284 565 312 565 346V586C565 625 534 657 495 657C456 657 425 625 425 586H334C334 676 407 751 497 751C588 751 661 676 661 586Z";
const SHEET = { from: "#ffffff", to: "#dfe3ec", angle: 160 };
const MINT = { from: "#4aeac6", to: "#13bd95", angle: 155 };

type Place = { x: number; y: number; w: number; h: number };
/** Words that stand alone, in the middle of an empty screen. */
const line = (id: string, text: string, size: number, more: object = {}): AdElement => ({ kind: "text", id, text, x: 540, y: 960, w: 980, h: size * 1.35, size, weight: 620, color: WHITE, ...more });
/** Words of the product, on one of its cards. */
const words = (id: string, text: string, at: Place, size: number, color: string, more: object = {}): AdElement => ({ kind: "text", id, text, ...at, size, color, weight: 600, align: "left", ...more });
const box = (id: string, at: Place, radius: number, fill: Extract<AdElement, { kind: "box" }>["fill"], more: object = {}): AdElement => ({ kind: "box", id, ...at, radius, fill, ...more });
const icon = (id: string, name: string, x: number, y: number, size: number, color: string, more: object = {}): AdElement => ({ kind: "icon", id, name, x, y, w: size, h: size, color, ...more });
const view = (zoom = 1, more: object = {}) => ({ zoom, x: 540, y: 960, tiltX: 0, tiltY: 0, roll: 0, ...more });
const glow = (color: string, y = 960, size = 1500) => ({ color, x: 540, y, size });

export const EXAMPLE_LOOK: AdLook = { name: "Junbi", font: "clean", feel: "smooth", touch: TEAL, music: { mood: "drive", bpm: 122, key: 5 } };

const CARDS = [{ id: "card-0", term: "Working memory", y: 520 }, { id: "card-1", term: "Chunking", y: 960 }, { id: "card-2", term: "Spacing effect", y: 1400 }];

/** What you do while you listen, standing along one long sound wave that the camera follows. */
const STEP = 760;
const CHORES = ["shirt", "dumbbell", "mountain"];
const walk = (i: number): AdMoment => ({
  beats: 2, bg: DARK, light: glow(i % 2 ? VIOLET : TEAL, 1100, 1500), camera: view(1, { x: 540 + i * STEP, tiltY: -10 + i * 9, roll: -2 + i * 1.5 }),
  ...(i ? {} : { melt: "play" }),
  elements: [
    { kind: "wave", id: "wave", x: 540, y: 1280, w: 6720, h: 300, bars: 181, color: { from: TEAL, to: VIOLET, angle: 90 }, ...(i ? {} : { from: "play" }) },
    ...CHORES.flatMap((name, n): AdElement[] => {
      const x = 540 + n * STEP;
      return [box(`tile-${n}`, { x, y: 800, w: 440, h: 440 }, 118, { from: "#232836", to: "#12151d", angle: 160 }, { stroke: { color: EDGE, width: 3 }, shadow: 1, ...(i ? {} : { wait: 0.25 + n * 0.25 }) }), icon(`chore-${n}`, name, x, 800, 230, n % 2 ? TEAL : WHITE, { stroke: 1.6, ...(i ? {} : { wait: 0.5 + n * 0.25 }) })];
    }),
  ],
});
const END = 540 + 2 * STEP;

export const EXAMPLE_MOMENTS: AdMoment[] = [
  { beats: 2, bg: DARK, light: glow(TEAL, 960, 1100), camera: view(), elements: [line("asks", "Too many notes?", 116, { y: 930 }), box("dot", { x: 540, y: 1090, w: 30, h: 30 }, 15, TEAL, { idle: "pulse" })] },
  // The line goes into the dot, and the dot opens into the box you paste them in.
  {
    beats: 5, bg: DARK, light: glow(TEAL), camera: view(1.02), melt: "dot", tap: "go",
    elements: [
      box("page", { x: 540, y: 960, w: 900, h: 760 }, 76, { from: "#1e222d", to: CARD, angle: 165 }, { from: "dot", stroke: { color: EDGE, width: 3 }, shadow: 1 }),
      words("note-1", "Working memory: a few ideas", { x: 540, y: 720, w: 760, h: 70 }, 44, MIST, { move: "type", wait: 0.75 }),
      words("note-2", "Chunking: grouping facts", { x: 540, y: 810, w: 760, h: 70 }, 44, MIST, { move: "type", wait: 1.75 }),
      words("note-3", "Spacing: short sessions", { x: 540, y: 900, w: 760, h: 70 }, 44, MIST, { move: "type", wait: 2.75 }),
      box("go", { x: 540, y: 1190, w: 740, h: 150 }, 75, TEAL, { wait: 3 }),
      icon("wand", "wand-sparkles", 320, 1190, 62, INK, { wait: 3.25 }), words("go-label", "Scan & Extract", { x: 610, y: 1190, w: 460, h: 86 }, 58, INK, { wait: 3.25 }),
    ],
  },
  // The button is a point of light, and that falls apart into cards.
  { beats: 2, bg: DARK, light: glow(VIOLET, 800), camera: view(1, { tiltX: 10, roll: -3 }), melt: "go", elements: CARDS.flatMap(({ id, term, y }, i) => [box(id, { x: 540, y, w: 860, h: 360 }, 60, i === 1 ? MINT : SHEET, { from: "go", shadow: 1 }), words(`${id}-term`, term, { x: 540, y, w: 720, h: 130 }, 88, INK, { wait: 0.4 + i * 0.25 })]) },
  // One of them comes closer and gives its answer.
  {
    beats: 3, bg: DARK, light: glow(TEAL, 1000), camera: view(1.03),
    elements: [
      ...CARDS.flatMap((c, i) => (i === 1 ? [] : [box(c.id, { x: 540, y: i ? 2300 : -380, w: 860, h: 360 }, 60, SHEET, { shadow: 1, rotate: i ? 8 : -8 })])),
      box("card-1", { x: 540, y: 960, w: 880, h: 880 }, 84, MINT, { shadow: 1 }),
      words("card-1-term", "Chunking", { x: 540, y: 730, w: 720, h: 170 }, 138, INK),
      words("answer", "Grouping facts\ninto bigger units.", { x: 540, y: 1090, w: 740, h: 240 }, 80, INK, { wait: 1, move: "words" }),
    ],
  },
  { beats: 2, bg: DARK, light: glow(VIOLET, 960, 1300), camera: view(), melt: "card-1", elements: [icon("ears", "headphones", 540, 780, 200, WHITE, { from: "card-1", stroke: 1.6 }), line("listen", "Study anywhere.", 122, { y: 1010, wait: 0.25 })] },
  // The headphones open into the player.
  {
    beats: 4, bg: DARK, light: glow(VIOLET, 760, 1700), camera: view(1.02), melt: "ears", tap: "play",
    elements: [
      box("cover", { x: 540, y: 760, w: 700, h: 700 }, 84, { from: TEAL, to: VIOLET, angle: 145 }, { from: "ears", shadow: 1 }),
      { kind: "wave", id: "voice", x: 540, y: 760, w: 480, h: 270, bars: 19, color: WHITE, wait: 0.5 },
      box("panel", { x: 540, y: 1330, w: 760, h: 380 }, 60, CARD, { stroke: { color: EDGE, width: 3 }, wait: 0.75 }),
      words("title", "How Memory Works", { x: 540, y: 1220, w: 640, h: 86 }, 60, WHITE, { wait: 1.25 }),
      { kind: "progress", id: "bar", x: 540, y: 1300, w: 640, h: 14, color: TEAL, track: "#262b36", value: 0.42, wait: 1.75 },
      icon("back", "rotate-ccw", 350, 1420, 72, WHITE, { wait: 2 }), box("play", { x: 540, y: 1420, w: 140, h: 140 }, 70, WHITE, { wait: 2.25 }), icon("start", "play", 546, 1420, 62, INK, { wait: 2.5, solid: true }), icon("forward", "rotate-cw", 730, 1420, 72, WHITE, { wait: 2.75 }),
    ],
  },
  walk(0), walk(1), walk(2),
  {
    beats: 5, bg: DARK, light: glow(TEAL, 760, 1500), camera: view(1, { x: END }), melt: "tile-2",
    elements: [
      box("tile", { x: END, y: 760, w: 360, h: 360 }, 88, MINT, { from: "tile-2", glow: TEAL }), { kind: "path", id: "mark", x: END, y: 760, w: 360, h: 360, d: J, size: 1024, color: WHITE, wait: 0.5 },
      line("name", "Junbi", 168, { x: END, y: 1080, weight: 700, wait: 0.75 }),
      line("last", "Study while you do\nanything else.", 68, { x: END, y: 1280, h: 190, color: MIST, move: "words", wait: 1.5 }),
      line("address", "junbi.study", 48, { x: END, y: 1470, color: TEAL, move: "words", wait: 2.5 }),
    ],
  },
];
