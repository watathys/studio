// What these people have for heads: a coin, an apple, a light bulb. Our own designs. Each is a body for the face to sit
// on, with something on top that swings a moment after the rest. Pure data.
import { ellipse, limb, TAU, xform, type Pt } from "../flat/geom";
import { bar, blob, box, oval, poly, round, type Color, type Shape } from "../flat/shapes";
import { INK, WHITE } from "./face";

export type HeadKind = "coin" | "apple" | "bulb" | "flower" | "bear" | "sack" | "clock" | "pencil" | "cupcake" | "egg" | "mushroom" | "cat" | "lemon";
export interface HeadParts { back: Shape[]; base: Shape[]; top: Shape[]; /** where the face goes */ face: readonly [number, number, number]; skin: Color }

export const CY = -418;
const R = 116;

const turned = (shapes: readonly Shape[], x: number, y: number, a: number): Shape[] => shapes.map((s) => ({ ...s, p: xform(s.p.map(([px, py]) => [px - x, py - y] as const), x, y, a) }));
const both = (p: (k: 1 | -1) => Shape[]): Shape[] => ([-1, 1] as const).flatMap(p);
const put = (p: readonly Pt[], y = CY): Pt[] => p.map(([a, b]) => [a, b + y] as const);
/** A bean of light on the side the lamp is. */
const shine = (x: number, y: number, rx: number, ry: number, a = -0.6): Shape[] => [{ p: ellipse(x, y, rx, ry, 24, 0, TAU, a), c: "#fff8e4", line: 0 }, { p: ellipse(x + rx * 1.25, y - ry * 1.5, ry * 0.8, ry * 0.8, 14), c: "#fff8e4", line: 0 }];

/** `c` is its colour, `c2` its second one; `sway` = how far behind the body the topping is, radians. */
export function headOf(kind: HeadKind, c: Color, c2: Color, turn: number, sway: number): HeadParts {
  const fx = turn * 15;
  const top = CY - R;
  switch (kind) {
    case "coin": return {
      back: [oval(-turn * 14 || -8, CY + 3, R, R, c2)], skin: c,
      base: [oval(0, CY, R, R, c), { p: [...ellipse(0, CY, 100, 100, 48), [100, CY], ...ellipse(0, CY, 95, 95, 48).reverse(), [95, CY]], c: c2, line: 0 }, ...shine(-70, CY - 68, 24, 9)], top: [], face: [fx, CY + 2, 0.94],
    };
    case "apple": return {
      back: turned([{ p: limb([[0, top + 24], [6, top - 14], [22, top - 40]], 13, 17), c: "#7a4a2c" }, blob([[16, top - 8], [44, top - 46], [92, top - 48], [78, top - 12], [44, top + 4]], c2)], 0, top + 20, sway),
      base: [blob(put([[0, -92], [44, -116], [98, -92], [122, -22], [104, 58], [56, 108], [0, 98], [-56, 108], [-104, 58], [-122, -22], [-98, -92], [-44, -116]]), c), ...shine(-78, CY - 58, 25, 10)], top: [], face: [fx, CY + 6, 0.96], skin: c,
    };
    case "bulb": return {
      back: [], skin: c,
      base: [round(-40, CY + 84, 80, 22, 10, c2), round(-36, CY + 102, 72, 20, 9, c2), blob(put([[0, -126], [74, -104], [118, -36], [106, 34], [58, 76], [44, 98], [-44, 98], [-58, 76], [-106, 34], [-118, -36], [-74, -104]]), c), ...shine(-74, CY - 66, 26, 10)],
      top: turned(([-0.5, 0, 0.5] as const).map((a) => bar([[Math.sin(a) * 146, CY - Math.cos(a) * 146], [Math.sin(a) * 172, CY - Math.cos(a) * 172]], 11, "#ffd75e", { line: 0.7 })), 0, CY, sway * 0.6), face: [fx, CY - 8, 0.92],
    };
    case "flower": return {
      back: turned(Array.from({ length: 9 }, (_, i): Shape => { const a = (i / 9) * TAU + 0.17; return { p: ellipse(Math.cos(a) * 96, CY + Math.sin(a) * 96, 56, 43, 28, 0, TAU, a), c }; }), 0, CY, sway * 0.8),
      base: [oval(0, CY, 98, 96, c2), ...shine(-62, CY - 54, 18, 7)], top: [], face: [fx * 0.8, CY, 0.84], skin: c2,
    };
    case "bear": case "cat": {
      const ears = kind === "bear"
        ? both((k) => [oval(k * 84, top + 22, 38, 38, c), oval(k * 84, top + 24, 20, 20, c2, { line: 0 })])
        : both((k) => [blob([[k * 34, top + 22], [k * 70, top - 34], [k * 98, top - 54], [k * 112, top + 6], [k * 108, CY - 36]], c), poly([[k * 66, top + 10], [k * 92, top - 28], [k * 98, top + 24]], c2, { line: 0 })]);
      return { back: turned(ears, 0, CY, sway * 0.2), base: [blob(put([[0, -110], [76, -96], [122, -24], [112, 52], [54, 102], [0, 108], [-54, 102], [-112, 52], [-122, -24], [-76, -96]]), c), oval(fx * 1.2, CY + 56, 62, 46, c2, { line: 0.5 }), ...shine(-78, CY - 56, 22, 8)], top: [], face: [fx, CY, 0.94], skin: c };
    }
    case "sack": return {
      back: turned([blob([[-34, top + 26], [-58, top - 20], [-26, top - 34], [0, top - 18], [28, top - 38], [58, top - 20], [34, top + 26]], c)], 0, top + 20, sway),
      base: [blob(put([[-34, -104], [34, -104], [86, -54], [126, 24], [110, 92], [50, 110], [-50, 110], [-110, 92], [-126, 24], [-86, -54]]), c), round(-46, top + 4, 92, 20, 10, c2), ...shine(-78, CY - 14, 20, 8, -1)], top: [], face: [fx, CY + 18, 0.92], skin: c,
    };
    case "clock": return {
      back: turned([bar([[0, top + 10], [0, top - 34]], 11, INK), oval(0, top - 38, 15, 13, c2), ...both((k) => [{ p: ellipse(k * 62, top + 2, 42, 34, 26, 0, TAU, k * 0.55), c: c2 }])], 0, top + 24, sway * 0.7),
      base: [...both((k) => [bar([[k * 60, CY + 84], [k * 82, CY + 118]], 20, c2, { line: 0.9 })]), oval(0, CY, R, R, c), oval(0, CY, 94, 94, WHITE, { line: 0.6 }), ...Array.from({ length: 12 }, (_, i): Shape => { const a = (i / 12) * TAU; return bar([[Math.sin(a) * 87, CY - Math.cos(a) * 87], [Math.sin(a) * (i % 3 ? 81 : 75), CY - Math.cos(a) * (i % 3 ? 81 : 75)]], 5, INK); })], top: [], face: [fx * 0.6, CY, 0.82], skin: WHITE,
    };
    case "pencil": return {
      back: [], skin: c,
      base: [poly([[-82, CY - 52], [0, top - 58], [82, CY - 52]], "#f3cf9c"), poly([[-25, top - 13], [0, top - 58], [25, top - 13], [0, top - 4]], c2), blob(put([[-86, -54], [-58, -74], [-30, -54], [0, -76], [30, -54], [58, -74], [86, -54], [90, 20], [86, 100], [0, 108], [-86, 100], [-90, 20]]), c), bar([[-58, CY + 92], [-60, CY - 40]], 7, "#fff3c0")], top: [], face: [fx * 0.7, CY + 12, 0.84],
    };
    case "cupcake": return {
      back: [], skin: c2,
      base: [poly(put([[-104, -34], [104, -34], [80, 108], [-80, 108]]), c2), ...[-3, -2, 2, 3].map((i) => bar(put([[i * 29, -20], [i * 23, 102]]), 4, "#c98f4e"))],
      top: [blob(put([[-120, -26], [-122, -66], [-84, -90], [-70, -126], [-20, -152], [28, -150], [72, -124], [86, -90], [122, -66], [120, -26], [82, -36], [46, -20], [8, -38], [-36, -20], [-80, -38]]), c), bar(put([[-76, -84], [-10, -70], [78, -88]]), 7, "#fff3ec"), bar(put([[-56, -122], [4, -110], [58, -124]]), 6, "#fff3ec"), ...turned([oval(0, CY - 168, 22, 21, "#e0332f"), bar([[4, CY - 186], [20, CY - 214]], 6, INK)], 0, CY - 150, sway)], face: [fx, CY + 32, 0.82],
    };
    case "egg": return {
      back: turned([bar([[0, top + 6], [-16, top - 30]], 10, c2, { line: 0.7 }), bar([[0, top + 6], [4, top - 38]], 10, c2, { line: 0.7 }), bar([[0, top + 6], [24, top - 26]], 10, c2, { line: 0.7 })], 0, top + 10, sway),
      base: [blob(put([[0, -122], [62, -92], [104, -14], [104, 48], [66, 98], [0, 112], [-66, 98], [-104, 48], [-104, -14], [-62, -92]]), c), bar(put([[34, -108], [42, -82], [62, -84], [62, -58]]), 5, INK), ...shine(-62, CY - 56, 20, 8)], top: [], face: [fx, CY + 10, 0.92], skin: c,
    };
    case "mushroom": return {
      back: [], base: [blob(put([[-78, -30], [78, -30], [88, 40], [70, 100], [0, 110], [-70, 100], [-88, 40]]), c2)],
      top: turned([blob(put([[-138, -26], [-116, -92], [-50, -134], [50, -134], [116, -92], [138, -26], [80, -14], [0, -24], [-80, -14]]), c), oval(-64, CY - 84, 23, 17, WHITE, { line: 0 }), oval(22, CY - 108, 25, 15, WHITE, { line: 0 }), oval(88, CY - 58, 18, 15, WHITE, { line: 0 })], 0, CY - 20, sway * 0.5), face: [fx, CY + 34, 0.76], skin: c2,
    };
    default: return { // lemon
      back: turned([blob([[6, top + 6], [34, top - 32], [78, top - 30], [60, top], [28, top + 14]], c2)], 0, top + 10, sway),
      base: [blob(put([[0, -118], [24, -102], [86, -74], [116, 0], [86, 74], [24, 102], [0, 116], [-24, 102], [-86, 74], [-116, 0], [-86, -74], [-24, -102]]), c), ...shine(-70, CY - 48, 20, 8)], top: [], face: [fx, CY, 0.9], skin: c,
    };
  }
}
/** A hard hat, worn a little too small. */
export const hardhat = (c: Color): Shape[] => [blob([[-86, CY - 72], [-76, CY - 126], [0, CY - 158], [76, CY - 126], [86, CY - 72]], c), round(-112, CY - 84, 224, 20, 10, c), round(-13, CY - 160, 26, 78, 10, c, { line: 0.8 })];
/** A top hat on one side of the head. */
export const tophat = (c: Color, band: Color): Shape[] => turned([box(-44, CY - 206, 88, 80, c), box(-44, CY - 144, 88, 18, band, { line: 0.5 }), round(-74, CY - 130, 148, 18, 9, c)], 0, CY - 120, 0.2);
