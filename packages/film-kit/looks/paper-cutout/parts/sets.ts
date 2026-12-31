// The places the flat styles share, as layers of flat shapes on a 1080 x 1920 plate (painted 360 px past every edge).
// A person is about 620 px tall and stands near y = 1400, so a table top is ~1120 and a door ~770 tall. Pure data.
import { ellipse, hash, limb } from "./geom";
import { bar, blob, box, oval, poly, round, type Role, type Shape } from "./shapes";
/** how far a place is painted past every edge of the page */
export const BLEED = 360;
export const FRAME = { w: 1080, h: 1920 } as const;


export interface Lamp { x: number; y: number; r: number; /** on in daylight too */ always?: boolean }
export interface Board { x: number; y: number; w: number; h: number; /** the layer it hangs in */ layer: "back" | "mid"; /** what is on it when the shot has no sign */ idle?: Shape[] }
export interface FlatSet {
  id: string;
  description: string;
  outdoor: boolean;
  /** where the wall meets the floor, or the ground meets the sky */
  floorY: number;
  /** where the cast's feet go at z = 0 */
  feetY: number;
  /** wall and floor, or sky and ground */
  bg: Shape[];
  /** on the wall, or far away */
  back: Shape[];
  /** furniture just behind the cast */
  mid: Shape[];
  board?: Board;
  lamps: Lamp[];
  /** what may hang close to the lens: a lampshade, unless the place is older than that */
  hangs?: "lantern";
  /** where people and placed props may stand */
  x: readonly [number, number];
  /** furniture between us and the cast: a desk they sit at, a bench they work at, the covers of a bed */
  front?: Shape[];
  /** the top of that furniture, where placed things go instead of the floor */
  surface?: number;
  /** the least room between two people, where they hold things out to each other */
  apart?: number;
  /** how people are here: at the desk, (the first of them) in bed, or one giant head. Without it they stand */
  posture?: "sit" | "lie" | "bust";
  /** in a bed, or as a giant: where the middle of the first person's head is, and how tall they would be */
  head?: { x: number; y: number; h?: number };
  /** holes in the wall with the real sky of the shot's light behind them */
  panes?: readonly { x: number; y: number; w: number; h: number }[];
  /** a wall clock that tells the time of the shot's light */
  clock?: { x: number; y: number; r: number };
  /** soft light from things on the front furniture */
  glows?: readonly Lamp[];
}

const [L, R, T, B] = [-BLEED, FRAME.w + BLEED, -BLEED, FRAME.h + BLEED];
const [SL, SR] = [-220, 1300]; // where the stage curtains and the outer towers stand
const FLOOR = 1290;
const FEET = 1400;

export const room = (wall: Role, floor: Role): Shape[] => [
  box(L, T, R - L, FLOOR - T, wall, { line: 0, dir: 90 }),
  box(L, FLOOR, R - L, B - FLOOR, floor, { line: 0, dir: 0 }),
  box(L, FLOOR - 34, R - L, 34, "trim", { line: 0, dir: 0 }),
];
const open = (ground: Role): Shape[] => [
  box(L, T, R - L, FLOOR - T, "sky", { line: 0, dir: 0 }),
  box(L, FLOOR, R - L, B - FLOOR, ground, { line: 0, dir: 0 }),
];
const cloud = (x: number, y: number, k = 1): Shape =>
  blob([[-120, 14], [-92, -18], [-44, -22], [-10, -50], [44, -34], [66, -12], [112, -10], [124, 16]].map(([a, b]) => [x + a! * k, y + b! * k] as const), "cloud", { line: 0, dir: 0 });
export const pendant = (x: number, y: number, c: Role = "accent"): Shape[] => [
  bar([[x, T], [x, y - 60]], 5, "dark"), poly([[x - 22, y - 62], [x + 22, y - 62], [x + 78, y], [x - 78, y]], c), oval(x, y + 2, 34, 18, "glow", { lit: true, line: 0 }),
];
const windowPane = (x: number, y: number, w: number, h: number): Shape[] => [
  box(x - 18, y - 18, w + 36, h + 36, "trim"), box(x, y, w, h, "glass", { line: 0.6, dir: 90 }),
  poly([[x + w * 0.16, y + h], [x + w * 0.42, y], [x + w * 0.58, y], [x + w * 0.32, y + h]], "white", { line: 0, dir: 70 }),
  box(x + w / 2 - 6, y, 12, h, "trim", { line: 0 }), box(x, y + h * 0.42, w, 12, "trim", { line: 0 }), box(x - 34, y + h + 16, w + 68, 24, "trim"),
];
export const boardOn = (b: Board): Shape[] => [round(b.x - 18, b.y - 18, b.w + 36, b.h + 36, 10, "boardEdge"), box(b.x, b.y, b.w, b.h, "board", { line: 0.6 })];
const jar = (x: number, y: number, i: number): Shape[] => {
  const c = (["accent", "accent2", "accent3", "gold", "leaf"] as const)[i % 5]!;
  const h = 54 + (i * 17) % 34;
  return i % 3 === 1 ? [box(x, y - h, 54, h, c), box(x, y - h * 0.65, 54, h * 0.3, "paper", { line: 0 })] : [round(x, y - h + 10, 48, h - 10, 10, c), box(x + 12, y - h, 24, 14, "dark", { line: 0.5 })];
};
const shelf = (x: number, y: number, w: number, from: number): Shape[] => [
  box(x, y, w, 18, "wood"), ...Array.from({ length: Math.floor((w - 20) / 70) }, (_, i) => jar(x + 18 + i * 70, y, i + from)).flat(),
];
const plant = (x: number, y: number, k = 1): Shape[] => [
  ...[[-60, -230, -0.55], [58, -244, 0.5], [0, -290, 0.04], [-34, -170, -1], [40, -166, 1]].map(([a, b, r], i): Shape => ({ p: ellipse(x + a! * k, y + b! * k, 26 * k, 70 * k, 22, 0, Math.PI * 2, r!), c: i % 2 ? "leaf" : "leafD" })),
  poly([[x - 52 * k, y - 100 * k], [x + 52 * k, y - 100 * k], [x + 38 * k, y], [x - 38 * k, y]], "pot"),
];
const lampPost = (x: number, y: number): Shape[] => [
  bar([[x, y], [x, y - 800]], 18, "dark"), box(x - 26, y - 26, 52, 26, "dark"), poly([[x - 26, y - 872], [x + 26, y - 872], [x + 38, y - 796], [x - 38, y - 796]], "glow", { lit: true }), poly([[x - 50, y - 870], [x + 50, y - 870], [x, y - 912]], "dark"),
];
const tree = (x: number, y: number, k = 1): Shape[] => [
  bar([[x, y], [x + 6 * k, y - 240 * k]], 34 * k, "woodD"), blob([[-150, -250], [-110, -390], [-10, -470], [110, -400], [160, -270], [60, -200], [-80, -196]].map(([a, b]) => [x + a! * k, y + b! * k] as const), "leafD"),
  blob([[-90, -300], [-50, -400], [30, -420], [80, -330], [10, -270]].map(([a, b]) => [x + a! * k, y + b! * k] as const), "leaf", { line: 0 }),
];
const towerWindows = (x: number, y: number, w: number, h: number, seed: number): Shape[] => {
  const out: Shape[] = [];
  for (let r = 0; r < Math.floor((h - 40) / 92); r++)
    for (let c = 0; c < Math.floor((w - 20) / 62); c++) out.push(box(x + 22 + c * 62, y + 34 + r * 92, 34, 52, hash(seed, r, c) > 0.45 ? "glow" : "glass", { line: 0.5, dir: 90, lit: hash(seed, r, c) > 0.45 }));
  return out;
};
const tower = (x: number, y: number, w: number, c: Role, seed: number): Shape[] => [box(x, y, w, FLOOR - y, c, { dir: 90 }), box(x - 8, y - 16, w + 16, 22, "trim"), ...towerWindows(x, y, w, FLOOR - y - 60, seed)];
const awning = (x: number, y: number, w: number, n: number): Shape[] =>
  Array.from({ length: n }, (_, i) => poly([[x + (w * i) / n, y], [x + (w * (i + 1)) / n, y], [x - 24 + ((w + 48) * (i + 1)) / n, y + 96], [x - 24 + ((w + 48) * i) / n, y + 96]], i % 2 ? "white" : "accent", { dir: 90, line: 0.6 }));

/** scribbled lines, so an unused board does not look empty */
const lines = (x: number, y: number, w: number, n: number, gap: number): Shape[] =>
  Array.from({ length: n }, (_, i) => bar([[x, y + i * gap], [x + w * (0.6 + 0.4 * hash(i, n, w)), y + i * gap]], 12, i ? "metalD" : "accent"));
const OFFICE_BOARD: Board = { x: 70, y: 560, w: 440, h: 300, layer: "back", idle: [...lines(110, 620, 180, 3, 44), box(350, 720, 34, 90, "accent2", { line: 0.6 }), box(394, 680, 34, 130, "accent3", { line: 0.6 }), box(438, 630, 34, 180, "accent", { line: 0.6 })] };
const SHOP_BOARD: Board = { x: 600, y: 480, w: 400, h: 210, layer: "back", idle: lines(650, 540, 300, 3, 48) };
const CAFE_BOARD: Board = { x: 80, y: 520, w: 320, h: 420, layer: "back", idle: lines(120, 590, 240, 6, 58) };
const LIVING_BOARD: Board = { x: 320, y: 420, w: 440, h: 270, layer: "back", idle: [box(320, 420, 440, 270, "sky", { line: 0 }), oval(640, 500, 36, 36, "sun", { line: 0 }), poly([[320, 690], [320, 610], [430, 530], [540, 610], [620, 570], [760, 650], [760, 690]], "hill", { line: 0.6 })] };
const STREET_BOARD: Board = { x: 560, y: 660, w: 440, h: 130, layer: "mid" };
const STAGE_BOARD: Board = { x: 220, y: 390, w: 640, h: 340, layer: "back" };
const WORK_BOARD: Board = { x: 600, y: 540, w: 380, h: 260, layer: "back", idle: lines(650, 600, 280, 4, 48) };
const IDEA_BOARD: Board = { x: 150, y: 300, w: 780, h: 420, layer: "back" };

export const SETS: readonly FlatSet[] = [
  {
    id: "office", description: "A small office: a whiteboard on the left wall, a window, a desk with a lit computer on the right, a plant. Sign: the whiteboard.",
    outdoor: false, floorY: FLOOR, feetY: FEET, board: OFFICE_BOARD, lamps: [{ x: 800, y: 1010, r: 420, always: true }, { x: 540, y: 360, r: 620 }], x: [150, 930],
    bg: room("wall", "floor"),
    back: [...boardOn(OFFICE_BOARD), ...windowPane(660, 520, 330, 430), ...pendant(540, 360)],
    mid: [...plant(70, 1340, 1.1), box(610, 1120, 26, 250, "woodD"), box(1060, 1120, 26, 250, "woodD"), box(850, 1140, 190, 160, "wood"), box(920, 1200, 50, 12, "metal", { line: 0.4 }), box(570, 1096, 560, 30, "wood"),
      box(800, 1050, 24, 50, "metalD"), round(690, 880, 250, 176, 10, "dark"), box(706, 896, 218, 140, "glow", { line: 0, lit: true }), round(740, 1086, 150, 12, 4, "metal", { line: 0.6 }), ...jar(990, 1096, 1)],
  },
  {
    id: "shop", description: "A small shop: shelves of jars and boxes, a sign over the counter, a till on the right. Any local store. Sign: the shop's board.",
    outdoor: false, floorY: FLOOR, feetY: FEET, board: SHOP_BOARD, lamps: [{ x: 300, y: 340, r: 560, always: true }, { x: 800, y: 340, r: 560, always: true }], x: [150, 930],
    bg: room("wall2", "floor2"),
    back: [...pendant(300, 330, "accent2"), ...pendant(800, 330, "accent2"), ...boardOn(SHOP_BOARD), box(40, 520, 470, 740, "woodD"), ...shelf(50, 700, 450, 0), ...shelf(50, 880, 450, 3), ...shelf(50, 1060, 450, 1), ...shelf(50, 1236, 450, 4), ...shelf(600, 860, 400, 2)],
    mid: [box(600, 1070, 600, 300, "wood"), ...[0, 1, 2, 3, 4].map((i) => box(622 + i * 116, 1120, 92, 220, "woodD", { line: 0.6, dir: 90 })), box(576, 1040, 660, 36, "trim"),
      box(860, 950, 190, 92, "metalD"), poly([[876, 950], [1034, 950], [1014, 880], [896, 880]], "metal"), box(906, 894, 98, 36, "glow", { line: 0.5, lit: true }), ...jar(640, 1040, 2), ...jar(720, 1040, 4)],
  },
  {
    id: "cafe", description: "A cozy cafe at a big window, three hanging lamps, a round table with two cups, a menu board on the left. Sign: the menu board.",
    outdoor: false, floorY: FLOOR, feetY: FEET, board: CAFE_BOARD, lamps: [{ x: 250, y: 360, r: 480, always: true }, { x: 560, y: 300, r: 480, always: true }, { x: 870, y: 380, r: 480, always: true }], x: [170, 900],
    bg: room("wall", "floor2"),
    back: [...windowPane(500, 500, 520, 560), ...boardOn(CAFE_BOARD), ...pendant(250, 350), ...pendant(560, 290, "accent2"), ...pendant(870, 370)],
    mid: [bar([[880, 1130], [880, 1350]], 26, "dark"), oval(880, 1356, 96, 20, "dark"), oval(880, 1124, 190, 36, "wood"), round(800, 1058, 54, 56, 10, "white"), round(920, 1064, 54, 56, 10, "accent3"),
      ...plant(30, 1350, 0.95), bar([[1080, 1140], [1096, 1380]], 14, "woodD"), round(1040, 980, 30, 190, 10, "woodD"), box(1030, 1150, 130, 24, "accent")],
  },
  {
    id: "living_room", description: "A home living room: a big sofa, a floor lamp, a framed picture, a rug. Home, customers, evenings. Sign: the picture frame.",
    outdoor: false, floorY: FLOOR, feetY: 1420, board: LIVING_BOARD, lamps: [{ x: 930, y: 800, r: 560, always: true }], x: [180, 900],
    bg: [...room("wall2", "floor"), oval(540, 1470, 520, 110, "rug", { dir: 0 })],
    back: [...boardOn(LIVING_BOARD), box(900, 480, 120, 14, "wood"), ...jar(920, 480, 0)],
    mid: [bar([[950, 860], [950, 1350]], 14, "metalD"), oval(950, 1354, 70, 14, "metalD"), poly([[886, 730], [1014, 730], [1060, 876], [840, 876]], "glow", { lit: true }),
      round(130, 1010, 700, 230, 50, "accent2"), round(90, 1110, 130, 230, 46, "accent2D"), round(740, 1110, 130, 230, 46, "accent2D"), round(200, 1170, 280, 90, 26, "accent2"), round(480, 1170, 280, 90, 26, "accent2"),
      box(200, 1254, 560, 70, "accent2D"), round(240, 1060, 130, 120, 26, "accent"), box(180, 1326, 24, 40, "woodD"), box(756, 1326, 24, 40, "woodD")],
  },
  {
    id: "street", description: "A main street: tall buildings with lit windows, a shop front with a striped awning and a sign, a street lamp. Sign: the shop sign.",
    outdoor: true, floorY: FLOOR, feetY: 1420, board: STREET_BOARD, lamps: [{ x: 200, y: 590, r: 520 }, { x: 780, y: 1060, r: 460, always: true }], x: [160, 940],
    bg: [...open("road"), box(L, FLOOR, R - L, 130, "floor", { line: 0, dir: 0 }), box(L, FLOOR + 130, R - L, 14, "trim", { line: 0, dir: 0 })],
    back: [cloud(220, 240), cloud(820, 150, 0.8), ...tower(-520, 560, 290, "build", 2), ...tower(SL, 470, 330, "build2", 3), ...tower(130, 640, 290, "build3", 5), ...tower(960, 380, 360, "build2", 8)],
    mid: [box(440, 560, 640, FLOOR - 560, "build"), ...boardOn(STREET_BOARD), box(490, 920, 390, 310, "glow", { lit: true, dir: 90 }), box(680, 920, 12, 310, "trim", { line: 0 }), ...shelf(500, 1180, 170, 1), ...shelf(700, 1180, 170, 2),
      box(910, 910, 140, FLOOR - 910, "accentD"), box(930, 940, 100, 180, "glow", { lit: true, line: 0.6 }), oval(926, 1150, 8, 8, "gold", { line: 0 }), ...awning(470, 820, 600, 9), ...lampPost(170, 1400)],
  },
  {
    id: "park", description: "A park on a hill: round trees, a bench, soft hills and an open sky. Fresh air, mornings, a new start. No sign.",
    outdoor: true, floorY: FLOOR, feetY: 1430, lamps: [], x: [170, 910],
    bg: open("grass"),
    back: [oval(800, 420, 110, 110, "sun", { lit: true, line: 0 }), cloud(250, 320, 1.2), cloud(720, 640, 0.9), blob([[L, 1120], [100, 1040], [420, 1080], [700, 1010], [1040, 1070], [R, 1030], [R, 1330], [L, 1330]], "hill2", { dir: 0 }), blob([[L, 1220], [200, 1160], [560, 1210], [900, 1140], [R, 1190], [R, 1360], [L, 1360]], "hill", { dir: 0 })],
    mid: [...tree(60, 1330, 1.25), ...tree(1030, 1310, 1), { p: limb([[620, 1300], [760, 1420], [640, 1620], [760, 2100]], 120, 420), c: "road", line: 0, dir: 70 } as Shape,
      box(330, 1180, 320, 26, "wood"), box(330, 1130, 320, 26, "wood"), box(320, 1238, 340, 26, "wood"), box(350, 1120, 18, 230, "metalD"), box(612, 1120, 18, 230, "metalD")],
  },
  {
    id: "stage", description: "A stage with red curtains and a big screen, lit from above. A launch, an announcement, a lesson. Sign: the screen.",
    outdoor: false, floorY: 1320, feetY: 1420, board: STAGE_BOARD, lamps: [{ x: 540, y: 700, r: 620, always: true }], x: [230, 850],
    bg: [box(L, T, R - L, 1320 - T, "dark", { line: 0, dir: 90 }), box(L, 1320, R - L, 250, "wood", { line: 0, dir: 0 }), box(L, 1570, R - L, B - 1570, "woodD", { line: 0, dir: 0 })],
    back: [...boardOn(STAGE_BOARD)],
    mid: [...[-2, -1, 0, 1, 2, 3].flatMap((i) => [box(SL + i * 94, T, 96, 1790, i % 2 ? "accent" : "accentD", { dir: 90, line: 0.6 }), box(SR - 96 - i * 94, T, 96, 1790, i % 2 ? "accent" : "accentD", { dir: 90, line: 0.6 })]),
      ...Array.from({ length: 10 }, (_, i) => blob([[L + i * 190, T], [L + (i + 1) * 190, T], [L + (i + 1) * 190 - 10, 200], [L + i * 190 + 95, 270], [L + i * 190 + 10, 200]], i % 2 ? "accentD" : "accent", { dir: 90 }))],
  },
  {
    id: "workshop", description: "A repair workshop: tools on a pegboard, a workbench with a vice, tyres, a slate on the wall. Trades and repairs. Sign: the slate.",
    outdoor: false, floorY: FLOOR, feetY: FEET, board: WORK_BOARD, lamps: [{ x: 540, y: 360, r: 640, always: true }], x: [160, 930],
    bg: room("wall", "road"),
    back: [box(50, 520, 470, 400, "wood"), bar([[130, 590], [130, 800]], 22, "metal"), oval(130, 590, 34, 34, "metal"), bar([[230, 640], [230, 820]], 20, "accentD"), box(180, 580, 100, 50, "metalD"), bar([[340, 600], [340, 720]], 10, "metal"), bar([[340, 720], [340, 820]], 26, "gold"),
      poly([[400, 600], [480, 660], [410, 820], [396, 820]], "metal"), ...boardOn(WORK_BOARD), ...pendant(540, 350, "leafD")],
    mid: [box(610, 1080, 560, 40, "wood"), box(640, 1120, 36, 250, "woodD"), box(1080, 1120, 36, 250, "woodD"), box(670, 1250, 420, 26, "woodD"), round(760, 1000, 130, 80, 8, "metalD"), box(800, 960, 50, 46, "metal"), bar([[890, 1040], [950, 1040]], 12, "metal"), ...jar(990, 1080, 3), box(720, 1180, 150, 70, "accent"), round(770, 1164, 50, 18, 6, "dark"),
      ...[0, 1, 2].flatMap((i) => [oval(90, 1330 - i * 74, 130, 46, "dark"), oval(90, 1320 - i * 74, 62, 18, "metalD", { line: 0.6 })])],
  },
  {
    id: "idea_wall", description: "A plain coloured wall with one very big board: numbers, steps, a comparison, a price. Sign: the big board.",
    outdoor: false, floorY: 1300, feetY: 1410, board: IDEA_BOARD, lamps: [{ x: 540, y: 700, r: 760, always: true }], x: [160, 920],
    bg: [box(L, T, R - L, 1300 - T, "accent3", { line: 0, dir: 90 }), box(L, 1300, R - L, B - 1300, "accent3D", { line: 0, dir: 0 })],
    back: [...boardOn(IDEA_BOARD), bar([[260, 742], [190, 1330]], 20, "wood"), bar([[820, 742], [890, 1330]], 20, "wood")],
    mid: [],
  },
];

export const setsById = <S extends { id: string }>(sets: readonly S[]): Readonly<Record<string, S>> => Object.fromEntries(sets.map((s) => [s.id, s]));
