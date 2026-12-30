// The furniture the system draws itself, so that people really sit at it, stand behind it and lie in it: the desk or
// counter across the front of the picture, a bed, a window. Shared by the built-in places and the ones made for a video.
import { BLEED, FRAME } from "./camera";
import { blob, box, oval, poly, round, type Color, type Shape } from "./shapes";

const [L, R, B] = [-BLEED, FRAME.w + BLEED, FRAME.h + BLEED];
/** the far and the near edge of a desk top */
export const DESK = { back: 1212, front: 1296 } as const;
/** feet this low put the desk at the waist, */
export const SEAT = 1500;
/** ... and this low, just under it */
export const BENCH = 1440;

/** A desk or counter right across the picture, down to its feet. */
export const deskTop = (wood: Color, front: Color): Shape[] => [
  poly([[L, DESK.back], [R, DESK.back], [R, DESK.front], [L, DESK.front]], wood, { line: 0 }), box(L, DESK.front, R - L, 22, front, { line: 0 }), box(L, DESK.front + 22, R - L, B - DESK.front, front, { line: 0 }), box(L, DESK.front + 22, R - L, 26, "dark", { line: 0 }),
  ...[-330, 40, 380, 720, 1060].flatMap((x) => [round(x, 1390, 320, 330, 12, "dark"), round(x + 6, 1396, 308, 318, 9, front)]), box(L, 1750, R - L, B - 1750, "dark", { line: 0 }),
];
/** The bars and the ledge of a window; the sky behind it is drawn from the light of the shot. */
export const frame = (x: number, y: number, w: number, h: number): Shape[] => [
  box(x - 20, y - 20, w + 40, 20, "trim"), box(x - 20, y, 20, h, "trim"), box(x + w, y, 20, h, "trim"), box(x + w / 2 - 6, y, 12, h, "trim", { line: 0 }), box(x, y + h * 0.45, w, 12, "trim", { line: 0 }), box(x - 36, y + h, w + 72, 26, "trim"),
];

/** A bed from the side, its head on the left: what is behind whoever lies in it, and the covers over them. */
export const BED = {
  feetY: 1400, head: { x: 352, y: 1098 }, /** right of this somebody is under the covers */ covered: 470,
  behind: (): Shape[] => [round(206, 920, 44, 440, 14, "woodD"), box(236, 1180, 840, 110, "white"), blob([[250, 1176], [262, 1106], [350, 1096], [440, 1112], [462, 1168], [440, 1196], [280, 1198]], "white")],
  over: (cover: Color = "accent2", fold: Color = "accent2D"): Shape[] => [
    blob([[424, 1070], [520, 1026], [640, 1034], [760, 1056], [880, 1050], [990, 1078], [1076, 1140], [1084, 1290], [700, 1306], [430, 1296], [404, 1180]], cover), blob([[640, 1050], [700, 1130], [690, 1240], [740, 1290], [764, 1200], [730, 1110]], fold, { line: 0 }), blob([[860, 1070], [900, 1150], [880, 1270], [930, 1280], [936, 1160]], fold, { line: 0 }),
    blob([[410, 1082], [446, 1052], [486, 1046], [474, 1130], [482, 1220], [476, 1298], [422, 1298], [400, 1180]], "white"), round(200, 1284, 910, 136, 10, "woodD"), box(214, 1300, 882, 8, "wood", { line: 0 }), round(300, 1330, 340, 66, 8, "wood"), round(690, 1330, 340, 66, 8, "wood"), oval(470, 1363, 9, 9, "gold"), oval(860, 1363, 9, 9, "gold"),
  ],
} as const;
