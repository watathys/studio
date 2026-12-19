// The face: two tall eyes that touch, pie-cut pupils, a ball of a nose and a mouth as wide as the mood. Pure data.
import { ellipse, type Pt } from "../flat/geom";
import type { FaceSpec } from "../flat/rig";
import { bar, blob, oval, poly, type Color, type Shape } from "../flat/shapes";

export const INK = "#2a1d20";
export const WHITE = "#fffaf0";
const [EW, EH] = [27, 43];

export interface Face { x: number; y: number; /** size, 1 = fills a round head */ k: number; /** the lids */ skin: Color; nose: Color; blush: Color; lashes?: boolean; glasses?: boolean; monocle?: boolean }

/** What a half-shut lid covers: the eye above a line that slopes towards (angry) or away from (sad) the nose. */
function lid(x: number, y: number, w: number, h: number, cut: number, slope: number, skin: Color, k: number): Shape[] {
  const edge = (px: number) => y + cut * h + (px - x) * slope;
  const cap = ellipse(x, y, w + 2, h + 2, 48, Math.PI, Math.PI * 2).filter(([px, py]) => py <= edge(px));
  if (cap.length < 3) return [];
  const [a, b] = [cap[0]!, cap[cap.length - 1]!];
  return [poly(cap, skin, { line: 0 }), bar([[a[0], edge(a[0])], [b[0], edge(b[0])]], 6 * k, INK)];
}

/** Half an ellipse, opening down (-1) or up (1). */
const arc = (x: number, y: number, w: number, h: number, dir: 1 | -1): Pt[] => Array.from({ length: 13 }, (_, i): Pt => { const a = Math.PI * (1 - i / 12); return [x + Math.cos(a) * w, y + dir * Math.sin(a) * h]; });

function eye([x, y]: Pt, f: FaceSpec, inner: 1 | -1, turn: number, blink: boolean, o: Face): Shape[] {
  const { k } = o;
  if (blink) return [bar(arc(x, y + 6 * k, 20 * k, 10 * k, 1), 7 * k, INK)];
  if (f.eyes === "arc") return [bar(arc(x, y + 12 * k, 21 * k, 30 * k, -1), 8 * k, INK)];
  const big = f.eyes === "wide" ? 1.12 : f.eyes === "pin" ? 1.18 : 1;
  const [w, h] = [EW * big * k, EH * big * k];
  const p = f.eyes === "pin" ? 0.55 : 1;
  const [px, py] = [x + (turn * 7 + inner * 3 + (f.look?.[0] ?? 0) * 1.6) * k, y + (7 + (f.look?.[1] ?? 0) * 2) * k];
  const [pw, ph] = [14 * k * p, 25 * k * p];
  const cut = f.eyes === "half" ? -0.52 : f.eyes === "squint" ? -0.3 : f.tilt < -2 ? -0.62 : null;
  return [
    oval(x, y, w, h, WHITE), oval(px, py, pw, ph, INK, { line: 0 }),
    poly([[px, py - ph * 0.05], [px + pw * 1.25, py - ph * 0.95], [px + pw * 1.25, py - ph * 0.12]], WHITE, { line: 0 }), // the slice
    ...(cut === null ? [] : lid(x, y, w, h, cut, -inner * -f.tilt * 0.055, o.skin, k)),
    ...(cut === null ? [] : [poly(ring(x, y, w, h, 2.6 * k), INK, { line: 0 })]),
  ];
}
const ring = (x: number, y: number, w: number, h: number, t: number): Pt[] => [...ellipse(x, y, w + t, h + t, 32), [x + w + t, y], ...ellipse(x, y, w - t, h - t, 32).reverse(), [x + w - t, y]];

export function mouth(kind: FaceSpec["mouth"], x: number, y: number, k = 1): Shape[] {
  const at = (p: readonly Pt[]): Pt[] => p.map(([a, b]) => [x + a * k, y + b * k] as const);
  const line = (p: readonly Pt[], w = 6.5): Shape => bar(at(p), w * k, INK);
  const ticks = (w: number, h: number): Shape[] => [line([[-w - 7, h + 5], [-w + 6, h - 7]]), line([[w + 7, h + 5], [w - 6, h - 7]])];
  const open = (w: number, h: number, teeth: boolean): Shape[] => [
    blob(at([[-w, -10], [-w * 0.4, -2], [0, 0], [w * 0.4, -2], [w, -10], [w * 0.82, h * 0.55], [w * 0.36, h], [-w * 0.36, h], [-w * 0.82, h * 0.55]]), "#7a1f2c"),
    blob(at([[-w * 0.5, h * 0.72], [0, h * 0.5], [w * 0.5, h * 0.72], [w * 0.3, h * 0.94], [-w * 0.3, h * 0.94]]), "#f0736a", { line: 0 }),
    ...(teeth ? [poly(at([[-w * 0.72, -4], [-w * 0.3, 1], [w * 0.3, 1], [w * 0.72, -4], [w * 0.62, h * 0.24], [0, h * 0.34], [-w * 0.62, h * 0.24]]), WHITE, { line: 0 })] : []),
  ];
  switch (kind) {
    case "grin": return [...open(50, 44, true), ...ticks(50, -10)];
    case "big_o": return open(38, 52, true);
    case "small_o": return [oval(x, y + 9 * k, 13 * k, 17 * k, "#7a1f2c"), oval(x, y + 17 * k, 8 * k, 6 * k, "#f0736a", { line: 0 })];
    case "smile": return [line([[-44, -10], [-24, 9], [0, 15], [24, 9], [44, -10]]), ...ticks(44, -10)];
    case "frown": return [line([[-22, 15], [-10, 5], [4, 4], [22, 14]]), line([[-7, 22], [7, 22]], 4.5)]; // a pout, not a grimace
    case "smirk": return [line([[-24, 6], [2, 11], [36, -9]]), line([[30, -16], [43, -3]])];
    case "purse": return [line([[-6, 6], [8, 1], [20, 6]])];
    default: return [line([[-24, 3], [0, 7], [24, 3]])];
  }
}

export function faceShapes(f: FaceSpec, turn: number, blink: boolean, o: Face): Shape[] {
  const { x, y, k } = o;
  const eyes: [Pt, 1 | -1, number][] = [[[x - 26 * k, y - 22 * k], 1, f.brow[0]], [[x + 26 * k, y - 22 * k], -1, f.brow[1]]];
  const order = turn > 0 ? [...eyes].reverse() : eyes; // the nearer eye overlaps the other
  const brows = eyes.map(([[ex, ey], inner, up]) => {
    const by = ey - (EH + 13 + up * 1.1) * k;
    return { p: bar([[ex + inner * 17 * k, by + f.tilt * 1.5 * k], [ex - inner * 2 * k, by - 5 * k - f.tilt * 0.2 * k], [ex - inner * 19 * k, by - f.tilt * 1.1 * k + 3 * k]], 8.5 * k, INK).p, c: INK, line: 0 } as Shape;
  });
  const cheeks = [-1, 1].map((s) => oval(x + s * 68 * k, y + 32 * k, 17 * k, 13 * k, o.blush, { line: 0 }));
  const glass = (ex: number, ey: number): Shape => ({ p: ring(ex, ey, 33 * k, 46 * k, 3.4 * k), c: INK, line: 0 });
  const [ml, mr] = [mouth(f.mouth, x + turn * 5 * k, y + 58 * k, k * 0.92), eyes[1]![0]];
  return [
    ...cheeks, ...order.flatMap(([at, inner]) => eye(at, f, inner, turn, blink, o)),
    ...(o.lashes ? eyes.flatMap(([[ex, ey], inner]) => [0, 1, 2].map((i) => bar([[ex - inner * (16 + i * 5) * k, ey - (33 - i * 9) * k], [ex - inner * (28 + i * 7) * k, ey - (47 - i * 12) * k]], 5 * k, INK))) : []),
    ...brows, ...ml,
    oval(x + turn * 11 * k, y + 22 * k, 19 * k, 14 * k, o.nose), oval(x + turn * 11 * k - 6 * k, y + 17 * k, 6 * k, 3.6 * k, WHITE, { line: 0 }),
    ...(o.glasses ? eyes.map(([[ex, ey]]) => glass(ex + Math.sign(ex - x) * 5 * k, ey)) : []),
    ...(o.monocle ? [glass(mr[0] + 4 * k, mr[1]), bar([[mr[0] + 36 * k, mr[1] + 14 * k], [mr[0] + 52 * k, mr[1] + 58 * k], [mr[0] + 40 * k, mr[1] + 104 * k]], 3 * k, INK)] : []),
  ];
}

const CHEER: FaceSpec = { eyes: "dot", brow: [2, 2], tilt: 0, mouth: "smile" };
/** Things have faces too. */
export const faceOn = (x: number, y: number, k: number, blink: boolean): Shape[] => [
  ...([1, -1] as const).flatMap((s) => eye([x - s * 25 * k, y - 10 * k], CHEER, s, 0, blink, { x, y, k, skin: WHITE, nose: INK, blush: WHITE })), ...mouth("smile", x, y + 44 * k, k * 0.8),
];
