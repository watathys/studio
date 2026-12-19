// The woodblock places: rooms of paper and wood, and the world outside them. Same scale as the shared sets: a person is
// about 620 px tall and stands near y = 1400. Every place is our own invention. Pure data.
import { BLEED, FRAME } from "../flat/camera";
import { ellipse, limb } from "../flat/geom";
import type { Board, FlatSet } from "../flat/sets";
import { bar, blob, box, oval, poly, round, type Role, type Shape } from "../flat/shapes";

const [L, R, T, B] = [-BLEED, FRAME.w + BLEED, -BLEED, FRAME.h + BLEED];
const FLOOR = 1290;
const FEET = 1400;
const NONE = { line: 0 } as const;

const tatami = (wall: Role): Shape[] => [
  box(L, T, R - L, FLOOR - T, wall, NONE), box(L, FLOOR, R - L, B - FLOOR, "floor", NONE), box(L, FLOOR - 26, R - L, 26, "woodD", NONE),
  ...[1420, 1640].map((y) => box(L, y, R - L, 16, "leafD", NONE)), ...[[180, 1290, 60, 1420], [820, 1290, 940, 1420], [420, 1436, 340, 1640], [1120, 1436, 1250, 1640]].map(([a, b, c, d]) => bar([[a!, b!], [c!, d!]], 12, "leafD")),
];
const boards = (wall: Role): Shape[] => [
  box(L, T, R - L, FLOOR - T, wall, NONE), box(L, FLOOR, R - L, B - FLOOR, "floor2", NONE), box(L, FLOOR - 26, R - L, 26, "woodD", NONE),
  ...[1370, 1480, 1620, 1800].map((y) => box(L, y, R - L, 4, "woodD", NONE)),
];
const ground = (c: Role): Shape[] => [box(L, T, R - L, FLOOR - T, "sky", NONE), box(L, FLOOR, R - L, B - FLOOR, c, NONE)];

/** A sliding paper screen with the light behind it. */
const shoji = (x: number, y: number, w: number, h: number, cols = 3, rows = 5): Shape[] => [
  box(x - 14, y - 14, w + 28, h + 28, "woodD"), box(x, y, w, h, "glass", NONE),
  ...Array.from({ length: cols - 1 }, (_, i) => box(x + ((i + 1) * w) / cols - 3, y, 6, h, "woodD", NONE)),
  ...Array.from({ length: rows - 1 }, (_, i) => box(x, y + ((i + 1) * h) / rows - 3, w, 6, "woodD", NONE)),
  box(x, y + h * 0.82, w, h * 0.18, "wood", { line: 0.6 }),
];
const lantern = (x: number, y: number, k = 1, c: Role = "accent"): Shape[] => [
  bar([[x, T], [x, y - 96 * k]], 3, "dark"), blob([[-58, -30], [-40, -84], [40, -84], [58, -30], [58, 30], [40, 84], [-40, 84], [-58, 30]].map(([a, b]) => [x + a! * k, y + b! * k] as const), c, { lit: true }),
  ...[-54, -27, 0, 27, 54].map((d) => bar([[x - (58 - Math.abs(d) * 0.22) * k, y + d * k], [x + (58 - Math.abs(d) * 0.22) * k, y + d * k]], 2.5 * k, "accentD", { lit: true })),
  box(x - 34 * k, y - 98 * k, 68 * k, 16 * k, "dark"), box(x - 34 * k, y + 82 * k, 68 * k, 16 * k, "dark"), bar([[x, y + 98 * k], [x, y + 132 * k]], 6 * k, "gold"),
];
const standLamp = (x: number, y: number): Shape[] => [box(x - 50, y - 300, 100, 260, "glow", { lit: true }), ...[-300, -214, -128, -46].map((d) => box(x - 56, y + d, 112, 8, "woodD", NONE)), box(x - 58, y - 304, 10, 304, "woodD"), box(x + 48, y - 304, 10, 304, "woodD")];
const pine = (x: number, y: number, k: number, s: 1 | -1 = 1): Shape[] => {
  const at = (a: number, b: number): readonly [number, number] => [x + a * k * s, y + b * k];
  const pad = (a: number, b: number, w: number, c: Role): Shape => blob([at(a - w, b + 8), at(a - w * 0.72, b - 30), at(a - w * 0.2, b - 52), at(a + w * 0.4, b - 44), at(a + w * 0.86, b - 22), at(a + w, b + 10), at(a + w * 0.2, b + 20)], c);
  return [{ p: limb([at(0, 0), at(-26, -190), at(48, -380), at(10, -560)], 54 * k, 20 * k), c: "woodD" }, bar([at(20, -300), at(-130, -370)], 16 * k, "woodD"), bar([at(40, -400), at(170, -470)], 14 * k, "woodD"), pad(-140, -380, 120, "leafD"), pad(170, -480, 130, "leaf"), pad(-40, -540, 130, "leaf"), pad(50, -640, 110, "leafD")];
};
const bamboo = (x: number, y: number, n: number): Shape[] => Array.from({ length: n }, (_, i): Shape[] => {
  const at = x + i * 58 + (i % 2) * 16;
  return [bar([[at, y], [at + 10 - i * 5, T]], 24, i % 2 ? "leaf" : "leafD", { line: 0.7 }), ...[0, 1, 2, 3, 4, 5].map((j) => box(at - 14, y - 200 - j * 210 - i * 40, 30, 6, "trim", NONE))];
}).flat();
const noren = (x: number, y: number, w: number, n: number, c: Role, h = 170): Shape[] => [
  box(x - 20, y - 18, w + 40, 16, "woodD"),
  ...Array.from({ length: n }, (_, i) => { const a = x + (i * w) / n; const q = w / n; return [poly([[a + 2, y], [a + q - 2, y], [a + q - 5, y + h], [a + 5, y + h + 6]], c), oval(a + q / 2, y + h * 0.52, q * 0.24, q * 0.24, "trim", NONE), oval(a + q / 2, y + h * 0.52, q * 0.13, q * 0.13, c, NONE)]; }).flat(),
];
const roof = (x: number, y: number, w: number, h: number): Shape[] => [
  poly([[x - 90, y + h], [x - 40, y + h * 0.7], [x + 50, y], [x + w - 50, y], [x + w + 40, y + h * 0.7], [x + w + 90, y + h]], "build2"),
  ...Array.from({ length: Math.floor(w / 62) }, (_, i) => bar([[x + 60 + i * 62 * ((w - 120) / w), y + 6], [x + i * 62 * 1.04 + 10, y + h - 8]], 4, "dark")),
  box(x - 94, y + h - 4, w + 188, 18, "dark"), round(x + 30, y - 16, w - 60, 26, 12, "dark"),
];
const house = (x: number, w: number, top: number, c: Role): Shape[] => [box(x, top + 110, w, FLOOR - top - 110, c), ...shoji(x + 40, top + 190, w - 80, 190, 4, 3), ...roof(x, top, w, 130)];
const vase = (x: number, y: number, k = 1): Shape[] => [
  bar([[x, y - 100 * k], [x - 30 * k, y - 230 * k], [x + 26 * k, y - 330 * k]], 8 * k, "woodD"), bar([[x - 16 * k, y - 190 * k], [x + 60 * k, y - 250 * k]], 6 * k, "woodD"),
  ...[[-32, -236], [26, -334], [62, -254], [4, -282], [-10, -180]].map(([a, b]) => oval(x + a! * k, y + b! * k, 17 * k, 16 * k, "rug", { line: 0.5 })),
  blob([[-20, -110], [20, -110], [26, -88], [48, -50], [34, 0], [-34, 0], [-48, -50], [-26, -88]].map(([a, b]) => [x + a! * k, y + b! * k] as const), "accent2"),
];
const barrel = (x: number, y: number, k = 1, c: Role = "wood"): Shape[] => [round(x - 70 * k, y - 150 * k, 140 * k, 150 * k, 16 * k, c), box(x - 72 * k, y - 126 * k, 144 * k, 12 * k, "gold", { line: 0.5 }), box(x - 72 * k, y - 42 * k, 144 * k, 12 * k, "gold", { line: 0.5 }), poly([[x, y - 108 * k], [x + 26 * k, y - 82 * k], [x, y - 56 * k], [x - 26 * k, y - 82 * k]], "accent", NONE)];
const cup = (x: number, y: number, c: Role = "accent2"): Shape[] => [poly([[x - 22, y - 34], [x + 22, y - 34], [x + 16, y], [x - 16, y]], c)];
const crates = (x: number, y: number): Shape[] => [[0, 0], [150, 0], [70, -96]].flatMap(([a, b]) => [box(x + a!, y + b! - 92, 138, 92, "wood"), box(x + a!, y + b! - 56, 138, 8, "woodD", NONE), ...[0, 1, 2, 3].map((i) => oval(x + a! + 24 + i * 30, y + b! - 94, 18, 17, (["accent", "gold", "leaf", "rug"] as const)[(i + a!) % 4]!, { line: 0.5 }))]);
const hills = (): Shape[] => [
  blob([[L, 1010], [-160, 880], [60, 960], [240, 840], [460, 950], [700, 820], [930, 930], [1180, 800], [R, 940], [R, 1320], [L, 1320]], "hill2", NONE),
  blob([[L, 1130], [-60, 1060], [220, 1120], [520, 1030], [820, 1120], [1120, 1040], [R, 1110], [R, 1330], [L, 1330]], "hill", NONE),
];
const bands = (): Shape[] => [[-260, 560, 640], [560, 420, 760], [120, 720, 560]].map(([x, y, w]) => round(x!, y!, w!, 34, 17, "cloud", NONE));

/** A hanging scroll or a paper board, with rods at both ends. */
const scroll = (b: Board): Shape[] => [box(b.x - 18, b.y - 34, b.w + 36, b.h + 68, "accent2D"), box(b.x, b.y, b.w, b.h, "board", NONE), round(b.x - 40, b.y - 52, b.w + 80, 24, 12, "woodD"), round(b.x - 40, b.y + b.h + 28, b.w + 80, 24, 12, "woodD")];
const branch = (b: Board): Shape[] => { // a spray of plum blossom, when nothing is written
  const at = (u: number, v: number): readonly [number, number] => [b.x + b.w * u, b.y + b.h * v];
  return [bar([at(0.08, 0.86), at(0.36, 0.56), at(0.62, 0.5), at(0.9, 0.16)], 9, "woodD"), bar([at(0.4, 0.55), at(0.5, 0.24)], 6, "woodD"), ...[[0.36, 0.5], [0.5, 0.22], [0.62, 0.44], [0.78, 0.36], [0.9, 0.14], [0.24, 0.74]].map(([u, v]) => oval(...at(u!, v!), 15, 14, "accent", NONE))];
};

const TEA: Board = { x: 110, y: 430, w: 300, h: 420, layer: "back" };
const SHOP: Board = { x: 600, y: 470, w: 400, h: 210, layer: "back" };
const ROOM: Board = { x: 90, y: 470, w: 420, h: 300, layer: "back" };
const HOME: Board = { x: 330, y: 400, w: 420, h: 260, layer: "back" };
const STREET: Board = { x: 560, y: 640, w: 440, h: 130, layer: "mid" };
const STAGE: Board = { x: 220, y: 370, w: 640, h: 340, layer: "back" };
const SHED: Board = { x: 600, y: 520, w: 380, h: 260, layer: "back" };
const WALL: Board = { x: 150, y: 320, w: 780, h: 420, layer: "back" };
const idle = (b: Board): Board => ({ ...b, idle: branch(b) });

const PLACES: readonly FlatSet[] = [
  {
    id: "tea_house", description: "A tea house: a round window on the garden, red lanterns, a low table with a teapot and two cups, a hanging scroll. Cafes, meetings, talks. Sign: the scroll.",
    outdoor: false, floorY: FLOOR, feetY: FEET, board: idle(TEA), lamps: [{ x: 520, y: 260, r: 520, always: true }, { x: 980, y: 320, r: 480, always: true }], x: [150, 930],
    bg: tatami("wall2"),
    back: [...scroll(TEA), oval(740, 740, 252, 252, "woodD"), oval(740, 740, 232, 232, "glass", NONE), blob([[512, 790], [620, 730], [760, 790], [880, 740], [966, 780], [930, 880], [840, 952], [740, 972], [640, 952], [550, 880]], "hill", NONE), oval(830, 640, 46, 46, "sun", NONE), bar([[740, 508], [740, 972]], 8, "woodD"), bar([[508, 740], [972, 740]], 8, "woodD"), ...lantern(520, 240, 0.8), ...lantern(985, 300, 0.95)],
    mid: [...vase(90, 1340, 1.1), box(620, 1170, 430, 28, "wood"), box(660, 1198, 24, 130, "woodD"), box(986, 1198, 24, 130, "woodD"), blob([[770, 1168], [760, 1120], [800, 1092], [860, 1092], [900, 1120], [890, 1168]], "dark"), bar([[896, 1130], [936, 1104]], 13, "dark"), bar([[784, 1096], [830, 1050], [876, 1096]], 8, "woodD"), ...cup(700, 1170), ...cup(984, 1170, "trim")],
  },
  {
    id: "market_shop", description: "A merchant's shop: shelves of jars and folded cloth, an indigo curtain, a long counter, barrels with red marks. Any local store. Sign: the board over the counter.",
    outdoor: false, floorY: FLOOR, feetY: FEET, board: idle(SHOP), lamps: [{ x: 300, y: 320, r: 520, always: true }], x: [150, 930],
    bg: boards("wall2"),
    back: [box(L, 190, R - L, 22, "woodD"), ...noren(60, 210, 470, 4, "accent2", 190), ...lantern(1030, 280, 0.8), ...scroll(SHOP), box(30, 500, 480, 760, "woodD"), ...[0, 1, 2].flatMap((r) => [box(50, 540 + r * 236, 440, 206, "dark", { line: 0.5 }), ...[0, 1, 2, 3].flatMap((i): Shape[] => { const [x, y] = [66 + i * 106, 744 + r * 236]; return (i + r) % 2 ? [0, 1, 2].map((j) => round(x, y - 34 - j * 34, 92, 32, 8, (["accent", "gold", "accent2", "trim", "rug"] as const)[(i + j + r) % 5]!, { line: 0.5 })) : [round(x + 8, y - 108, 76, 106, 22, (["accent2", "trim", "wood"] as const)[(i + r) % 3]!), box(x + 22, y - 124, 48, 20, "dark", { line: 0.5 })]; })])],
    mid: [box(590, 1080, 640, 290, "wood"), ...[0, 1, 2, 3].map((i) => box(614 + i * 150, 1120, 122, 210, "woodD", { line: 0.6 })), box(566, 1050, 690, 34, "trim"), box(850, 950, 170, 100, "woodD"), ...[0, 1, 2, 3, 4].map((i) => bar([[868 + i * 33, 966], [868 + i * 33, 1034]], 3, "gold")), ...[0, 1, 2, 3, 4].map((i) => oval(868 + i * 33, 984 + ((i * 17) % 34), 12, 8, "accent", NONE)), ...cup(680, 1050), ...barrel(40, 1380, 1)],
  },
  {
    id: "paper_room", description: "A quiet study: tall paper screens, a low writing desk with a lamp, papers and an ink stone, a wall scroll. Offices, planning, accounts. Sign: the wall scroll.",
    outdoor: false, floorY: FLOOR, feetY: FEET, board: idle(ROOM), lamps: [{ x: 960, y: 960, r: 460, always: true }], x: [150, 930],
    bg: tatami("wall"),
    back: [box(L, 210, R - L, 26, "woodD"), ...scroll(ROOM), ...shoji(600, 260, 210, 1000, 2, 6), ...shoji(840, 260, 210, 1000, 2, 6), ...shoji(1080, 260, 210, 1000, 2, 6)],
    mid: [...standLamp(985, 1150), box(560, 1150, 560, 30, "wood"), box(590, 1180, 34, 170, "woodD"), box(1056, 1180, 34, 170, "woodD"), poly([[640, 1150], [820, 1150], [800, 1134], [652, 1134]], "trim"), box(836, 1118, 66, 32, "dark"), bar([[852, 1118], [880, 1040]], 7, "woodD"), ...vase(70, 1350, 0.9)],
  },
  {
    id: "family_room", description: "A family home in the evening: painted screens with pines, a folding screen, cushions, a paper lamp, a framed picture. Home, customers. Sign: the hanging picture.",
    outdoor: false, floorY: FLOOR, feetY: FEET, board: idle(HOME), lamps: [{ x: 960, y: 960, r: 520, always: true }], x: [150, 930],
    bg: tatami("wall"),
    back: [box(L, 210, R - L, 24, "woodD"), ...scroll(HOME), ...[0, 1, 2, 3].flatMap((i): Shape[] => { const x = -40 + i * 290; return [box(x, 780, 280, 490, "gold"), box(x + 12, 792, 256, 466, "wall2", NONE)]; }), ...pine(250, 1262, 0.66), ...pine(850, 1262, 0.7, -1)],
    mid: [...standLamp(985, 1340), ...[[210, "accent"], [540, "accent2"]].map(([x, c]) => blob([[-110, 0], [-118, -34], [-70, -54], [70, -54], [118, -34], [110, 0]].map(([a, b]) => [Number(x) + Number(a), 1372 + Number(b)] as const), c as Role))],
  },
  {
    id: "lantern_street", description: "A town street at any hour: tiled roofs, a shop front with an indigo curtain and a wide sign, strings of red lanterns. Sign: the shop sign.",
    outdoor: true, floorY: FLOOR, feetY: FEET, board: STREET, lamps: [{ x: 160, y: 520, r: 420 }, { x: 420, y: 470, r: 380 }, { x: 1040, y: 560, r: 380 }], x: [150, 930],
    bg: ground("road"),
    back: [...bands(), ...hills(), ...house(-330, 420, 640, "build"), ...house(130, 340, 720, "build3"), ...house(1030, 400, 660, "build")],
    mid: [box(520, 600, 520, 720, "build3"), ...roof(520, 450, 520, 130), box(STREET.x - 14, STREET.y - 14, STREET.w + 28, STREET.h + 28, "woodD"), box(STREET.x, STREET.y, STREET.w, STREET.h, "board", NONE), ...shoji(560, 830, 200, 450, 2, 4), box(800, 830, 190, 450, "dark"), ...noren(790, 830, 210, 3, "accent2", 150), ...lantern(160, 500, 0.9), ...lantern(410, 440, 0.75), ...lantern(1085, 560, 0.85), ...barrel(470, 1340, 0.8)],
  },
  {
    id: "garden", description: "A garden with a red arched bridge over a stream, a pine, stones and far hills. Fresh air, mornings, a new start. No sign.",
    outdoor: true, floorY: FLOOR, feetY: FEET, lamps: [{ x: 150, y: 1010, r: 280 }], x: [150, 930],
    bg: ground("grass"),
    back: [...bands(), ...hills(), poly([[L, 1200], [R, 1170], [R, 1300], [L, 1300]], "accent2", NONE), ...[1216, 1240, 1266].map((y, i) => bar([[120 + i * 200, y], [420 + i * 210, y - 5]], 5, "trim")),
      { p: [...ellipse(560, 1300, 470, 250, 40, Math.PI, Math.PI * 2), ...ellipse(560, 1300, 430, 200, 40, Math.PI, Math.PI * 2).reverse()], c: "accent" }, ...[-320, -190, -60, 70, 200, 330].map((d) => { const y = 1300 - 250 * Math.sqrt(1 - (d / 470) ** 2); return box(550 + d, y - 92, 18, 100, "accentD"); }), { p: [...ellipse(560, 1210, 470, 250, 40, Math.PI * 1.08, Math.PI * 1.92), ...ellipse(560, 1228, 470, 250, 40, Math.PI * 1.08, Math.PI * 1.92).reverse()], c: "accent" }],
    mid: [...pine(980, 1350, 1.25, -1), box(110, 1180, 60, 160, "metal"), poly([[60, 1120], [220, 1120], [180, 1060], [100, 1060]], "metalD"), box(90, 1118, 100, 66, "glow", { lit: true }), blob([[-30, 1400], [-10, 1340], [60, 1322], [130, 1346], [150, 1400]], "metalD"), blob([[740, 1390], [760, 1348], [820, 1340], [860, 1390]], "metal")],
  },
  {
    id: "rice_field", description: "Open rice fields under a wide sky with far hills and a lone hut. Work, patience, growth, the long road. No sign.",
    outdoor: true, floorY: FLOOR, feetY: FEET, lamps: [{ x: 190, y: 1120, r: 260 }], x: [150, 930],
    bg: ground("grass"),
    back: [...bands(), ...hills(), box(110, 1110, 170, 150, "build"), poly([[60, 1120], [195, 990], [330, 1120]], "woodD"), box(160, 1170, 60, 90, "glow", { lit: true, line: 0.6 })],
    mid: [poly([[L, 1330], [R, 1300], [R, 1356], [L, 1380]], "accent2", NONE), ...Array.from({ length: 22 }, (_, i) => [-12, 0, 12].map((d) => bar([[-330 + i * 82, 1362], [-330 + i * 82 + d * 1.6, 1300 - (i % 3) * 8]], 6, i % 2 ? "leaf" : "leafD"))).flat()],
  },
  {
    id: "stage", description: "A theatre stage: a painted pine behind, a striped curtain at both sides, a big paper board, a row of lanterns. A launch, an announcement, a lesson. Sign: the board.",
    outdoor: false, floorY: FLOOR, feetY: FEET, board: idle(STAGE), lamps: [{ x: 540, y: 520, r: 720, always: true }], x: [190, 890],
    bg: boards("gold"),
    back: [...pine(220, 1264, 1), ...pine(880, 1264, 0.9, -1), ...scroll(STAGE)],
    mid: [...[L, R - 520].flatMap((x) => Array.from({ length: 7 }, (_, i) => box(x + i * 76 - (x > 0 ? -60 : 60), T, 76, 1640, (["accent2D", "accent", "leafD"] as const)[i % 3]!, { line: 0.5 }))), box(L, T, R - L, 500, "woodD"), ...[110, 290, 470, 650, 830, 1010].flatMap((x) => lantern(x, 230, 0.66))],
  },
  {
    id: "workshop", description: "A craftsman's shed: saws and planes on the wall, a work bench, planks, bamboo. Trades and repairs. Sign: the board on the wall.",
    outdoor: false, floorY: FLOOR, feetY: FEET, board: idle(SHED), lamps: [{ x: 540, y: 340, r: 560, always: true }], x: [150, 930],
    bg: boards("wall"),
    back: [box(L, 250, R - L, 30, "woodD"), ...scroll(SHED), box(60, 480, 470, 16, "woodD"), poly([[110, 496], [150, 496], [196, 800], [100, 800]], "metal"), bar([[130, 420], [130, 500]], 20, "wood"), bar([[280, 500], [280, 780]], 18, "wood"), box(236, 500, 88, 50, "metalD"), bar([[400, 500], [400, 700]], 14, "wood"), poly([[384, 700], [416, 700], [422, 810], [378, 810]], "metal"), ...lantern(540, 300, 0.7), ...bamboo(1090, 1270, 3)],
    mid: [box(560, 1110, 580, 40, "wood"), box(600, 1150, 44, 220, "woodD"), box(1040, 1150, 44, 220, "woodD"), box(690, 1070, 170, 40, "wood"), poly([[740, 1070], [770, 1030], [800, 1070]], "metalD"), ...[0, 1, 2].map((i) => blob([[900 + i * 46, 1108], [892 + i * 46, 1086], [914 + i * 46, 1074], [932 + i * 46, 1094], [924 + i * 46, 1108]], "gold", { line: 0.6 })), ...crates(-60, 1380)],
  },
  {
    id: "scroll_wall", description: "A bare wall with one very wide scroll: numbers, steps, a comparison, a price. Sign: the big scroll.",
    outdoor: false, floorY: FLOOR, feetY: FEET, board: WALL, lamps: [], x: [150, 930],
    bg: tatami("wall2"),
    back: [...scroll(WALL)],
    mid: [],
  },
];
export const SETS: readonly FlatSet[] = PLACES.map((p) => ({ ...p, hangs: "lantern" }));
