// A finished spec ad, for Bookends (a journal with an assistant called Wren). The designer reads it to see how an ad gives a
// reason: the trouble first, then the product taking it away, then what is better, with few words and one thing at a time.
import type { AdElement, AdLook, AdMoment } from "@lore/shared";

const [INK, GREY, LINE, CHIP, WHITE, GREEN, DEEP] = ["#23261f", "#7b7d74", "#dedbd0", "#e8efe9", "#ffffff", "#2e5946", "#1d3d30"] as const;
/** A bad day, everywhere in the ad. */
const DULL = { from: "#4a4c46", to: "#31332e", angle: 160 };
const PAGE: AdMoment["bg"] = ["#f8f7f3", "#efede6"];
const NIGHT: AdMoment["bg"] = [GREEN, DEEP];
const LEAF = { from: "#3b7059", to: GREEN, angle: 160 };

type Place = { x: number; y: number; w: number; h: number };
const box = (id: string, at: Place, radius: number, fill: Extract<AdElement, { kind: "box" }>["fill"], more: object = {}): AdElement => ({ kind: "box", id, ...at, radius, fill, ...more });
const card = (id: string, at: Place, more: object = {}): AdElement => box(id, at, 64, WHITE, { stroke: { color: LINE, width: 3 }, shadow: 0.7, ...more });
const icon = (id: string, name: string, x: number, y: number, size: number, color: string, more: object = {}): AdElement => ({ kind: "icon", id, name, x, y, w: size, h: size, color, ...more });
/** Words that stand alone, in the middle of an empty screen. */
const line = (id: string, text: string, size: number, color: string, more: object = {}): AdElement => ({ kind: "text", id, text, x: 540, y: 960, w: 1000, h: size * 1.4, size, color, weight: 500, ...more });
/** Words of the product, on one of its cards. */
const words = (id: string, text: string, at: Place, size: number, color: string, more: object = {}): AdElement => ({ kind: "text", id, text, ...at, size, color, align: "left", ...more });
const small = (id: string, text: string, at: Place, size: number, color: string, more: object = {}): AdElement => words(id, text, at, size, color, { plain: true, weight: 480, ...more });
const view = (zoom: number, more: object = {}) => ({ zoom, x: 540, y: 960, tiltX: 0, tiltY: 0, roll: 0, ...more });

export const BOOKENDS_LINES = ["Write your day.", "See what's slowing you down."];
export const BOOKENDS_LOOK: AdLook = { name: "Bookends", font: "elegant", feel: "smooth", touch: "#4f9a78", music: { mood: "chill", bpm: 116, key: 7 } };

/** Many days: before, when bad ones keep coming back, and after, when they get fewer and stop. */
const BAD = [1, 4, 8, 10, 16, 19, 23];
const BAD_LATER = [1, 4, 8];
const COLUMNS = 5;
const COUNT = 25;
const DAY = { size: 156, gap: 28 };
const dayAt = (i: number): Place => ({ x: 540 + ((i % COLUMNS) - 2) * (DAY.size + DAY.gap), y: 960 + (Math.floor(i / COLUMNS) - 2) * (DAY.size + DAY.gap), w: DAY.size, h: DAY.size });
const TODAY = 12;
type Mood = "blank" | "bad" | "good";
const FILLS = { blank: WHITE, bad: DULL, good: LEAF } as const;
const EDGES = { blank: LINE, bad: "#31332e", good: GREEN } as const;
const day = (id: string, i: number, mood: Mood, more: object = {}): AdElement => box(id, dayAt(i), 40, FILLS[mood], { stroke: { color: EDGES[mood], width: 3 }, shadow: 0.25, ...more });
/** The sign of a tired day. It is on the card with the answer too, so the days explain themselves. */
const tired = (i: number, wait: number): AdElement => icon(`tired-${i}`, "battery-low", dayAt(i).x, dayAt(i).y, 78, WHITE, { wait });
const others = Array.from({ length: COUNT }, (_, i) => i).filter((i) => i !== TODAY);
const far = (i: number) => Math.hypot((i % COLUMNS) - 2, Math.floor(i / COLUMNS) - 2);

/** A late night, and the bad day after it. */
const NIGHTS = [0, 1, 2];
const pair = (n: number): AdElement[] => {
  const [y, wait] = [1000 + n * 170, 2 + n * 0.75];
  return [
    box(`night-${n}`, { x: 270, y, w: 136, h: 136 }, 40, CHIP, { wait }), icon(`moon-${n}`, "moon", 270, y, 68, GREEN, { wait: wait + 0.1 }),
    box(`link-${n}`, { x: 540, y, w: 300, h: 8 }, 4, LINE, { wait: wait + 0.2 }),
    box(`after-${n}`, { x: 810, y, w: 136, h: 136 }, 40, DULL, { wait: wait + 0.4 }), icon(`low-${n}`, "battery-low", 810, y, 72, WHITE, { wait: wait + 0.5 }),
  ];
};

export const BOOKENDS_MOMENTS: AdMoment[] = [
  // The trouble, in the words of whoever has it.
  { beats: 3, bg: PAGE, camera: view(1), elements: [line("trouble", "What's slowing\nyou down?", 132, INK, { y: 930, h: 330 }), box("dot", { x: 540, y: 1170, w: 30, h: 30 }, 15, GREEN, { idle: "pulse", wait: 0.8 })] },
  {
    beats: 2, bg: PAGE, camera: view(1.05), tap: "write", melt: "dot",
    elements: [box("write", { x: 540, y: 960, w: 620, h: 230 }, 115, LEAF, { from: "dot", shadow: 0.8 }), icon("pen", "pen-line", 400, 960, 92, WHITE, { wait: 0.35, stroke: 1.9 }), small("write-label", "Write", { x: 620, y: 960, w: 280, h: 130 }, 96, WHITE, { wait: 0.4, weight: 620 })],
  },
  // The button is the page you write on.
  {
    beats: 5, bg: PAGE, camera: view(1.04),
    elements: [
      card("write", { x: 540, y: 960, w: 880, h: 640 }),
      small("date", "TUESDAY", { x: 540, y: 750, w: 740, h: 60 }, 38, GREY, { wait: 0.6, weight: 600 }),
      words("entry-1", "Up until 2am again.", { x: 540, y: 920, w: 740, h: 110 }, 72, INK, { move: "type", wait: 0.9 }),
      words("entry-2", "Tired all day.", { x: 540, y: 1090, w: 740, h: 110 }, 72, INK, { move: "type", wait: 2.8 }),
    ],
  },
  // The page is one of many days, and the bad ones keep coming back.
  { beats: 1, bg: PAGE, camera: view(0.9), elements: [day("write", TODAY, "blank"), ...others.map((i) => day(`day-${i}`, i, "blank", { wait: 0.1 + far(i) * 0.2 }))] },
  { beats: 3, bg: PAGE, camera: view(0.93, { tiltX: 14, roll: -4 }), elements: [day("write", TODAY, "bad", { wait: 1 }), ...others.map((i) => day(`day-${i}`, i, BAD.includes(i) ? "bad" : "blank", { wait: BAD.includes(i) ? BAD.indexOf(i) * 0.3 : 0 })), ...BAD.map((i, n) => tired(i, 0.1 + n * 0.3)), tired(TODAY, 1.1)] },
  // All days go into one point, and that is what Wren has seen.
  { beats: 3, bg: NIGHT, light: { color: "#5fae8b", x: 540, y: 960, size: 1700 }, camera: view(1), melt: "write", elements: [icon("wren", "sparkles", 540, 730, 190, WHITE, { from: "write", stroke: 1.5 }), line("finds-1", "Wren finds", 132, WHITE, { y: 960, wait: 0.3 }), line("finds-2", "the pattern.", 132, WHITE, { y: 1105, wait: 1 })] },
  // What comes back gets the most room and time, and shows it as well as says it.
  {
    beats: 6, bg: PAGE, light: { color: "#cfe8da", x: 540, y: 960, size: 1500 }, camera: view(1.02), melt: "wren",
    elements: [
      card("noticed", { x: 540, y: 960, w: 900, h: 1040 }, { from: "wren" }),
      small("who", "What Wren has noticed", { x: 540, y: 540, w: 760, h: 80 }, 48, GREY, { wait: 0.4, weight: 560 }),
      words("insight", "Late night,\ntired day.", { x: 540, y: 740, w: 760, h: 240 }, 104, INK, { wait: 0.9 }),
      ...NIGHTS.flatMap(pair),
    ],
  },
  // What that is worth.
  { beats: 3, bg: NIGHT, light: { color: "#5fae8b", x: 540, y: 960, size: 1700 }, camera: view(1), melt: "noticed", elements: [line("payoff-1", "Now you can", 140, WHITE, { y: 855, wait: 0.2 }), line("payoff-2", "change it.", 140, WHITE, { y: 1008, wait: 1 }), box("seed", { x: 540, y: 1190, w: 34, h: 34 }, 17, WHITE, { from: "noticed", idle: "pulse" })] },
  // The same days again. This time they turn good, and the bad ones stop.
  { beats: 5, bg: PAGE, camera: view(0.93, { tiltX: 10, roll: 3 }), melt: "seed", elements: [day("write", TODAY, "good", { from: "seed" }), ...others.map((i) => day(`day-${i}`, i, BAD_LATER.includes(i) ? "bad" : "good", { wait: 0.2 + i * 0.13 })), ...BAD_LATER.map((i) => tired(i, 0.3 + i * 0.13))] },
  {
    beats: 5, bg: PAGE, camera: view(1), melt: "write",
    elements: [
      box("logo", { x: 540, y: 760, w: 330, h: 330 }, 94, LEAF, { from: "write", shadow: 0.8 }), icon("book", "book-open", 540, 760, 178, WHITE, { wait: 0.4 }),
      line("name", "Bookends", 158, INK, { y: 1070, wait: 0.6 }),
      line("last-1", BOOKENDS_LINES[0]!, 62, GREY, { y: 1215, wait: 1.2, move: "words" }), line("last-2", BOOKENDS_LINES[1]!, 62, INK, { y: 1295, wait: 1.6, move: "words" }),
      small("address", "assistant.thyshansen.com", { x: 540, y: 1430, w: 900, h: 70 }, 44, GREEN, { align: "center", wait: 2.2, move: "words", weight: 560 }),
    ],
  },
];
