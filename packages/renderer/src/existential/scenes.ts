// Existential's furnished places: where people study, sleep and do research. Each has furniture IN FRONT of the cast, so
// they really sit at the desk, stand behind the bench and lie under the covers. Flat shapes on the shared plate. Pure data.
import { BLEED, FRAME } from "../flat/camera";
import { hash, type Pt } from "../flat/geom";
import { BED, BENCH, DESK, deskTop, frame, SEAT } from "../flat/furniture";
import { paperStack } from "../flat/props";
import { boardOn, pendant, room, type Board, type FlatSet } from "../flat/sets";
import { bar, blob, box, oval, poly, round, type Color, type Role, type Shape } from "../flat/shapes";

const [L, R] = [-BLEED, FRAME.w + BLEED];
const FLOOR = 1290;

const SPINES: readonly Role[] = ["accent", "accent2", "leafD", "accent3D", "accentD", "accent2D", "wood", "gold", "paper"];
/** Books side by side on a shelf, some leaning, with a gap now and then. `y` is the shelf. */
function books(x: number, y: number, w: number, tall: number, seed: number): Shape[] {
  const out: Shape[] = [];
  for (let at = x, i = 0; at < x + w - 34; i++) {
    const [t, h] = [18 + hash(i, seed) * 20, tall * (0.66 + hash(i, seed, 1) * 0.3)];
    const c = SPINES[Math.floor(hash(i, seed, 2) * SPINES.length)]!;
    if (hash(i, seed, 3) < 0.1) { out.push(poly([[at, y], [at + t, y], [at + t + 24, y - h + 5], [at + 24, y - h]], c)); at += t + 28; continue; }
    out.push(box(at, y - h, t, h, c), box(at + 3, y - h * 0.8, t - 6, 5, "paper", { line: 0 }));
    at += t + (hash(i, seed, 4) < 0.08 ? 26 : 2);
  }
  return out;
}
const shelfOf = (x: number, y: number, w: number, tall: number, seed: number): Shape[] => [...books(x + 8, y, w - 12, tall, seed), box(x - 8, y, w + 16, 16, "woodD")];

/** An open book lying on the desk. */
const openBook = (x: number, y: number, k: number, cover: Color): Shape[] => {
  const at = (p: readonly Pt[]): Pt[] => p.map(([a, b]) => [x + a * k, y + b * k] as const);
  const row = (a: Pt, b: Pt) => bar(at([a, b]), 3.4 * k, "metalD");
  return [
    poly(at([[-124, 8], [-98, -44], [98, -44], [124, 8], [0, 18]]), cover), poly(at([[-116, 0], [-92, -48], [-40, -54], [0, -42], [0, 10], [-56, -6]]), "white"), poly(at([[116, 0], [92, -48], [40, -54], [0, -42], [0, 10], [56, -6]]), "paper"),
    ...[0, 1, 2, 3].flatMap((i) => [row([-88 - i * 4, -40 + i * 10], [-14, -34 + i * 10]), row([88 + i * 4, -40 + i * 10], [14, -34 + i * 10])]),
  ];
};
const sheetOn = (x: number, y: number, k = 1, lean = 0): Shape[] => [
  poly([[x - 62 * k, y], [x + 54 * k, y], [x + (44 + lean) * k, y - 42 * k], [x + (-44 + lean) * k, y - 42 * k]], "white"),
  ...[0, 1, 2, 3].map((i) => bar([[x + (-42 + lean * (i / 4)) * k, y - (7 + i * 9) * k], [x + (30 - (i % 2) * 18 + lean * (i / 4)) * k, y - (7 + i * 9) * k]], 3 * k, "metalD")),
];
const mug = (x: number, y: number, c: Color): Shape[] => [bar([[x + 20, y - 44], [x + 40, y - 40], [x + 38, y - 16], [x + 20, y - 14]], 8, c), round(x - 24, y - 60, 48, 60, 8, c), oval(x, y - 58, 22, 6, "dark", { line: 0 })];
const deskLamp = (x: number, y: number, dir: 1 | -1, shade: Color): Shape[] => [
  oval(x, y - 6, 52, 13, "metalD"), bar([[x, y - 10], [x + dir * 26, y - 170], [x - dir * 34, y - 300]], 11, "metalD"),
  poly([[x - dir * 18, y - 330], [x - dir * 62, y - 306], [x - dir * 132, y - 226], [x - dir * 28, y - 204]], shade), oval(x - dir * 80, y - 216, 44, 13, "glow", { lit: true, line: 0 }),
];
/** An open laptop at the side of the desk, its lit screen turned to whoever sits there and to us. */
const laptop = (x: number, y: number): Shape[] => [
  poly([[x - 176, y], [x + 6, y], [x + 110, y - 62], [x - 84, y - 62]], "metal"), poly([[x - 128, y - 14], [x - 6, y - 14], [x + 72, y - 54], [x - 66, y - 54]], "metalD", { line: 0 }),
  poly([[x + 2, y], [x + 116, y - 64], [x + 154, y - 262], [x + 42, y - 226]], "dark"), poly([[x + 16, y - 22], [x + 110, y - 76], [x + 142, y - 244], [x + 50, y - 212]], "#cfe4ff", { lit: true, line: 0 }),
  ...[0, 1, 2, 3, 4].map((i) => bar([[x + 60 - i * 5, y - 188 + i * 32], [x + (i % 2 ? 100 : 122) - i * 5, y - (i % 2 ? 202 : 210) + i * 32]], 7, i ? "#7d9cc4" : "#d85f4c", { lit: true })),
];
const pencils = (x: number, y: number): Shape[] => [bar([[x - 9, y - 50], [x - 18, y - 104]], 8, "gold"), bar([[x + 2, y - 50], [x + 4, y - 116]], 8, "accent"), bar([[x + 12, y - 50], [x + 24, y - 98]], 8, "accent2"), round(x - 25, y - 62, 50, 62, 6, "leafD")];
const pileOf = (x: number, y: number, n: number, seed: number): Shape[] => Array.from({ length: n }, (_, i): Shape[] => {
  const [w, dx] = [176 - hash(i, seed) * 38, (hash(i, seed, 1) - 0.5) * 24];
  return [round(x + dx - w / 2, y - 30 - i * 31, w, 30, 5, SPINES[(i * 2 + seed) % 7]!), box(x + dx + w / 2 - 12, y - 25 - i * 31, 12, 20, "paper", { line: 0 })];
}).flat();
const curtain = (x: number, y: number, h: number, c: Color, dark: Color): Shape[] => [box(x, y, 84, h, c), ...[18, 46, 70].map((d) => box(x + d, y, 7, h, dark, { line: 0 }))];
const brain = (x: number, y: number, k: number, c: Color, crease: Color): Shape[] => {
  const at = (p: readonly Pt[]): Pt[] => p.map(([a, b]) => [x + a * k, y + b * k] as const);
  return [blob(at([[-88, 12], [-92, -30], [-58, -62], [-10, -74], [44, -66], [86, -34], [92, 8], [62, 34], [24, 36], [16, 62], [-6, 60], [-12, 34], [-56, 38]]), c),
    ...([[[-60, -20], [-34, -36], [-20, -14]], [[-6, -50], [14, -32], [2, -10]], [[34, -42], [52, -20], [34, -4]], [[-50, 12], [-20, 8], [4, 18]], [[24, 14], [52, 8], [66, -8]]] as Pt[][]).map((p) => bar(at(p), 7 * k, crease))];
};
const chalk = (x: number, y: number, w: number, n: number, gap: number): Shape[] => Array.from({ length: n }, (_, i) => bar([[x, y + i * gap], [x + w * (0.55 + 0.45 * hash(i, n, w)), y + i * gap]], 7, "cloud"));
const bottle = (x: number, y: number, i: number): Shape[] => {
  const c = (["accent2", "leaf", "accent3", "accent"] as const)[i % 4]!;
  return i % 2 ? [poly([[x + 15, y - 66], [x + 27, y - 66], [x + 27, y - 42], [x + 44, y], [x - 2, y], [x + 15, y - 42]], "metal"), poly([[x + 8, y - 22], [x + 34, y - 22], [x + 42, y - 3], [x, y - 3]], c, { line: 0 })] : [round(x, y - 62, 40, 62, 8, c), box(x + 11, y - 78, 18, 18, "dark"), box(x + 4, y - 44, 32, 22, "paper", { line: 0 })];
};
const microscope = (x: number, y: number): Shape[] => [
  round(x - 62, y - 20, 124, 20, 8, "dark"), bar([[x + 36, y - 18], [x + 54, y - 96], [x + 14, y - 168]], 19, "metal"), box(x - 48, y - 76, 84, 12, "metalD"), bar([[x + 26, y - 188], [x - 24, y - 96]], 32, "metalD"), bar([[x + 40, y - 214], [x + 28, y - 192]], 20, "dark"), oval(x + 46, y - 92, 14, 14, "gold"),
];
/** A pyramid that ticks: how fast to read, a hundred years ago. */
const metronome = (x: number, y: number): Shape[] => [poly([[x - 46, y], [x + 46, y], [x + 18, y - 136], [x - 18, y - 136]], "wood"), poly([[x - 28, y - 26], [x + 28, y - 26], [x + 12, y - 122], [x - 12, y - 122]], "paper", { line: 0 }), bar([[x, y - 30], [x + 26, y - 146]], 5, "dark"), box(x + 12, y - 116, 20, 16, "gold")];

const NOTES_BOARD: Board = { x: 540, y: 420, w: 420, h: 220, layer: "back", idle: [
  ...([[572, 446, "gold"], [668, 460, "paper"], [762, 440, "accent2"], [858, 456, "paper"], [604, 540, "accent"], [702, 548, "gold"], [806, 540, "white"]] as const).flatMap(([x, y, c]): Shape[] => [box(x, y, 74, 70, c), bar([[x + 12, y + 24], [x + 60, y + 24]], 4, "dark"), bar([[x + 12, y + 42], [x + 46, y + 42]], 4, "dark")]),
] };
const LAB_BOARD: Board = { x: 200, y: 430, w: 680, h: 320, layer: "back", idle: [...brain(390, 590, 1.25, "accent3D", "board"), bar([[520, 560], [580, 530]], 6, "cloud"), ...chalk(600, 510, 230, 4, 48)] };
const TEST_BOARD: Board = { x: 220, y: 430, w: 640, h: 300, layer: "back", idle: [...chalk(280, 500, 200, 4, 54), ...chalk(580, 500, 200, 4, 54)] };
const LIBRARY_BOARD: Board = { x: 210, y: 400, w: 660, h: 210, layer: "back", idle: chalk(280, 455, 520, 3, 52) };
const BED_BOARD: Board = { x: 90, y: 440, w: 400, h: 230, layer: "back", idle: [box(90, 440, 400, 230, "hill2", { line: 0 }), oval(390, 520, 34, 34, "sun", { line: 0 }), poly([[90, 670], [90, 600], [220, 520], [330, 610], [400, 570], [490, 640], [490, 670]], "hill", { line: 0 })] };

const libraryWall = (): Shape[] => [box(L, 330, R - L, FLOOR - 330, "woodD", { line: 0 }), ...[0, 1, 2, 3, 4].flatMap((r) => [0, 1, 2, 3, 4].flatMap((c) => shelfOf(-300 + c * 340, 480 + r * 186, 316, 146, r * 7 + c))), ...[0, 1, 2, 3, 4, 5].map((c) => box(-330 + c * 340, 330, 26, FLOOR - 330, "wood"))];

export const SCENES: readonly FlatSet[] = [
  {
    id: "study_desk", description: "A student's room at a desk piled with stacks of paper, open books and an open laptop, by a lamp and a window. They sit. Studying, cramming, homework, working late. Sign: the pinboard.",
    outdoor: false, floorY: FLOOR, feetY: SEAT, posture: "sit", surface: DESK.front - 8, board: NOTES_BOARD, x: [500, 560], lamps: [],
    panes: [{ x: 110, y: 430, w: 300, h: 380 }], clock: { x: 474, y: 500, r: 46 }, glows: [{ x: 790, y: 1060, r: 400 }, { x: 800, y: 1170, r: 210 }],
    bg: room("wall", "floor"),
    back: [...frame(110, 430, 300, 380), ...curtain(30, 390, 520, "accentD", "woodD"), round(522, 402, 456, 256, 8, "wood"), box(540, 420, 420, 220, "woodD", { line: 0 }), ...shelfOf(610, 850, 420, 130, 5), ...shelfOf(610, 1030, 420, 130, 11)],
    mid: [round(446, 1030, 188, 300, 26, "woodD"), ...deskLamp(706, 1228, -1, "accent")], // behind them, clear of what they hold
    front: [...deskTop("wood", "woodD"), ...paperStack(118, 1262, 158, 372, 3), ...paperStack(272, 1276, 148, 214, 8), ...pencils(384, 1246), ...laptop(800, 1286), ...openBook(500, 1282, 0.98, "accentD"), ...sheetOn(330, 1294, 0.8, -8), ...mug(966, 1290, "accent2")],
  },
  {
    id: "research_lab", description: "A university lab: a big blackboard, shelves of bottles, a brain poster, and a long bench in front with a microscope and notes. Scientists, studies, experiments. Sign: the blackboard.",
    outdoor: false, floorY: FLOOR, feetY: BENCH, surface: DESK.front - 8, board: LAB_BOARD, x: [330, 760], apart: 390, lamps: [{ x: 110, y: 380, r: 460, always: true }, { x: 970, y: 380, r: 460, always: true }],
    bg: room("wall2", "floor2"),
    back: [...pendant(110, 370, "leafD"), ...pendant(970, 370, "leafD"), ...boardOn(LAB_BOARD), box(200, 764, 680, 14, "wood"), box(300, 754, 60, 10, "white", { line: 0 }),
      box(-60, 800, 330, 480, "woodD"), ...[930, 1060, 1190].flatMap((y, r) => [box(-50, y, 310, 14, "wood"), ...[0, 1, 2, 3, 4, 5].flatMap((i) => bottle(-44 + i * 51, y, i + r))]),
      box(820, 810, 220, 300, "paper"), ...brain(930, 930, 0.95, "accent", "accentD"), ...[0, 1, 2].map((i) => bar([[850, 1030 + i * 24], [i === 2 ? 950 : 1010, 1030 + i * 24]], 6, "metalD"))],
    mid: [],
    front: [...deskTop("metal", "metalD"), ...microscope(176, 1262), ...[0, 1, 2].flatMap((i) => bottle(890 + i * 58, 1258, i * 2 + 1)), ...pileOf(790, 1262, 3, 2), ...openBook(420, 1284, 0.8, "accent2D"), ...sheetOn(596, 1288, 0.95, 6), ...sheetOn(660, 1294, 0.8, -8)],
  },
  {
    id: "memory_test", description: "A plain test room: one or two people sit at a long table with word lists and a ticking metronome. Volunteers in a study, learning a list, an exam. Sign: the blackboard.",
    outdoor: false, floorY: FLOOR, feetY: SEAT, posture: "sit", surface: DESK.front - 8, board: TEST_BOARD, x: [270, 810], apart: 500, lamps: [{ x: 540, y: 340, r: 620, always: true }], clock: { x: 960, y: 560, r: 62 },
    bg: room("wall2", "floor"),
    back: [box(L, 860, R - L, FLOOR - 894, "accent2D", { line: 0 }), box(L, 850, R - L, 14, "trim", { line: 0 }), ...pendant(540, 330, "accent3"), ...boardOn(TEST_BOARD), box(220, 744, 640, 14, "wood"), box(40, 520, 130, 770, "wood"), oval(150, 930, 9, 9, "gold")],
    mid: [],
    front: [...deskTop("wood", "woodD"), ...sheetOn(280, 1284, 1.35, 4), ...sheetOn(800, 1284, 1.35, -4), ...sheetOn(420, 1292, 0.9, 8), ...metronome(540, 1264), ...pencils(110, 1258), ...paperStack(980, 1262, 140, 90, 5)],
  },
  {
    id: "bedroom", description: "A bedroom with a window: the first person lies asleep in bed (awake with face worried, thinking, sad or surprised). A second one stands behind the bed, such as a researcher. Sign: the picture.",
    outdoor: false, floorY: FLOOR, feetY: 1400, posture: "lie", head: { x: 352, y: 1098 }, glows: [{ x: 640, y: 980, r: 520 }], board: BED_BOARD, x: [660, 860], lamps: [], panes: [{ x: 590, y: 420, w: 360, h: 420 }],
    bg: room("wall2", "floor2"),
    back: [...frame(590, 420, 360, 420), ...curtain(500, 380, 560, "accent2D", "dark"), ...curtain(956, 380, 560, "accent2D", "dark"), round(74, 424, 432, 262, 6, "wood"), box(90, 440, 400, 230, "board", { line: 0 })],
    mid: [...BED.behind(),
      box(40, 1130, 136, 220, "wood"), box(56, 1160, 104, 60, "woodD"), oval(108, 1190, 7, 7, "gold"), ...pileOf(108, 1130, 2, 3).map((s) => ({ ...s, p: s.p.map(([x, y]) => [108 + (x - 108) * 0.7, y] as const) })), oval(108, 1034, 34, 34, "accent"), oval(108, 1034, 25, 25, "paper", { line: 0 }), bar([[108, 1034], [108, 1016]], 4, "dark"), bar([[108, 1034], [120, 1040]], 4, "dark"), oval(84, 1002, 12, 10, "gold"), oval(132, 1002, 12, 10, "gold")],
    front: BED.over(),
  },
  {
    id: "library", description: "A library: walls full of books, someone reading at a table with open books, stacks and a brass lamp. Research, history, looking something up. Sign: the board over the shelves.",
    outdoor: false, floorY: FLOOR, feetY: SEAT, posture: "sit", surface: DESK.front - 8, board: LIBRARY_BOARD, x: [380, 700], lamps: [{ x: 110, y: 360, r: 480, always: true }, { x: 970, y: 360, r: 480, always: true }], glows: [{ x: 800, y: 1090, r: 330 }],
    bg: room("wall", "floor"), back: [...libraryWall(), ...boardOn(LIBRARY_BOARD), ...pendant(110, 350, "leafD"), ...pendant(970, 350, "leafD")], mid: [],
    front: [...deskTop("wood", "woodD"), ...pileOf(160, 1264, 7, 1), ...pileOf(330, 1276, 3, 4), ...deskLamp(880, 1262, 1, "leafD"), ...pileOf(985, 1284, 4, 5), ...openBook(540, 1282, 1.08, "accentD"), ...sheetOn(724, 1290, 0.95, 6)],
  },
];
