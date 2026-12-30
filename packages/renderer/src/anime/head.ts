// An 80s anime head: pointed chin, big shining eyes, hair in locks with a hard band of light. Same place and same
// faces as the shared cartoon head.
import { hat, NECK_Y, type FigureLook, type FigureSpec, type FigureState, type Head } from "../flat/figure";
import { mix } from "../flat/color";
import { ellipse, spline, type Pt } from "../flat/geom";
import type { FaceSpec } from "../flat/rig";
import { bar, blob, box, oval, poly, type Color, type Shape } from "../flat/shapes";

const WHITE = "#ffffff";
const blend = (a: Color, b: string, k: number): Color => mix(a, b, k) as Color;

/** The round of the hair from ear to ear over the top, `out` wider than the skull, starting and ending at `low`. */
const crown = (rx: number, top: number, low: number, out: number): Pt[] => spline([[-rx - out, low], [-rx - out + 1, top + 52], [-rx * 0.72, top + 6], [0, top - 12], [rx * 0.72, top + 6], [rx + out - 1, top + 52], [rx + out, low]], false, 7);
/** Points of hair along a line from right to left, each with two bowed sides. */
function tips(from: number, to: number, n: number, at: (x: number, i: number) => readonly [low: number, root: number], lean: number): Pt[] {
  const w = (to - from) / n;
  return Array.from({ length: n }, (_, i): Pt[] => {
    const x = from + w * i;
    const [low, root] = at(x + w / 2, i);
    const tip: Pt = [x + w * 0.5 + lean, low];
    const last = i === n - 1;
    return [[x + w * 0.16 + lean * 0.2, root + (low - root) * 0.42], [x + w * 0.3 + lean * 0.6, root + (low - root) * 0.78], tip, [x + w * 0.72 + lean * 0.5, root + (low - root) * 0.66], [x + w * 0.88 + lean * 0.1, root + (low - root) * 0.3], ...(last ? [] : [[x + w, root] as Pt])];
  }).flat();
}
/** Locks hanging over the brow, swept towards `lean`. */
const fringe = (rx: number, top: number, brow: number, n: number, lean: number, c: Color): Shape =>
  poly([...crown(rx, top, brow + 10, 7), ...tips(rx + 5, -rx - 5, n, (x, i) => [brow + (i % 2 ? -8 : 12) + Math.abs(x / rx) * 12, brow - 28], lean)], c);
/** A toothed band of light high on the crown, well clear of the brow; paler than the hair but still its colour. */
const shine = (rx: number, top: number, c: Color): Shape => {
  const y = top + 15;
  const edge = Array.from({ length: 7 }, (_, i): Pt => [rx * (0.46 - i * 0.153), y + (i % 2 ? 4 : 12) + Math.abs(i - 3) * 2]);
  return poly([...spline([[-rx * 0.5, y + 9], [-rx * 0.2, y - 1], [rx * 0.2, y - 1], [rx * 0.5, y + 9]], false, 4), ...edge], blend(c, WHITE, 0.34), { line: 0 });
};

function hair(s: FigureSpec, rx: number, ry: number, cy: number, t: number): { back: Shape[]; top: Shape[] } {
  const c = s.hair;
  const top = cy - ry;
  const brow = cy - ry * 0.2;
  const spiky = (out: number, low: number): Shape => {
    const pts = Array.from({ length: 15 }, (_, i): Pt => {
      const a = Math.PI * (1.08 - (i / 14) * 1.16);
      const r = i % 2 ? 1 : 1 + out / rx;
      return [Math.cos(a) * rx * 1.08 * r, cy - 6 - Math.sin(a) * ry * 1.03 * r];
    });
    return poly([...pts, [rx * 0.8, low], [-rx * 0.8, low]], c);
  };
  const fall = (low: number, wide: number, n = 5): Shape => poly([
    ...spline([[-rx - wide, low - 46], [-rx - wide * 0.8, cy + ry * 0.4], [-rx - 10, cy - ry * 0.3], [-rx * 0.72, top - 2], [0, top - 16], [rx * 0.72, top - 2], [rx + 10, cy - ry * 0.3], [rx + wide * 0.8, cy + ry * 0.4], [rx + wide, low - 46]], false, 7),
    ...tips(rx + wide, -rx - wide, n, (_x, i) => [low + (i % 2 ? 6 : -4), low - 34], 4),
  ], c);
  const locks = ([-1, 1] as const).map((k) => poly(spline([[k * (rx - 10), cy - ry * 0.4], [k * (rx + 8), cy - ry * 0.34], [k * (rx + 11), cy + ry * 0.1], [k * (rx + 4), cy + ry * 0.5], [k * (rx - 8), cy + ry * 0.84]], false, 6).concat(spline([[k * (rx - 8), cy + ry * 0.84], [k * (rx - 7), cy + ry * 0.4], [k * (rx - 14), cy]], false, 5)), c));
  const bright = shine(rx, top, c);
  switch (s.hairStyle) {
    case "bald": return { back: [], top: [bar([[-rx * 0.5, top + 20], [-rx * 0.1, top + 11]], 8, WHITE)] };
    case "long": return { back: [fall(cy + ry + 130, 26)], top: [...locks, fringe(rx, top, brow, 5, 8 * (t || 1), c), bright] };
    case "bob": return { back: [fall(cy + ry * 0.86, 16)], top: [...locks, fringe(rx, top, brow + 5, 6, 0, c), bright] };
    case "pony": return { back: [blob([[-t * rx * 0.5, top + 14], [-t * (rx + 46), top - 8], [-t * (rx + 92), cy + 20], [-t * (rx + 70), cy + ry + 54], [-t * (rx + 42), cy + ry * 0.6], [-t * (rx + 14), cy - 8]], c), spiky(2, cy)], top: [...locks, fringe(rx, top, brow, 5, 10 * (t || 1), c), bright, oval(-t * (rx + 16), top + 18, 13, 16, "accent")] };
    case "bun": return { back: [oval(-t * 16, top - 22, 37, 33, c), spiky(0, cy)], top: [...locks, fringe(rx, top, brow - 4, 4, 14 * (t || 1), c), bright] };
    case "curly": return { back: [[-58, 22], [-72, 62], [-34, -8], [4, -18], [42, -8], [64, 22], [74, 62], [-70, 100], [72, 100]].map(([x, y]) => oval(x! * (rx / 60), top + y!, 34, 34, c, { line: 0.8 })), top: [[-42, 22], [-14, 12], [16, 12], [44, 22]].map(([x, y]) => oval(x! * (rx / 60), top + y!, 23, 22, c, { line: 0.5 })).concat([bright]) };
    case "side": return { back: [spiky(5, cy + 4)], top: [poly([...crown(rx, top, brow + 16, 7), ...spline([[rx * 0.9, brow - 6], [rx * 0.62, brow - 26], [-rx * 0.34, brow - 34]], false, 5), ...spline([[-rx * 0.5, brow - 12], [-rx * 0.86, brow + 4]], false, 4)], c), bright, bar([[-rx * 0.36, brow - 36], [-rx * 0.3, top + 4]], 3, blend(c, "#140a2a", 0.4))] };
    case "quiff": return { back: [spiky(15, cy + 4)], top: [poly([...spline([[-rx - 7, brow + 12], [-rx - 5, top + 40], [-rx * 0.94, top - 20]], false, 5), ...spline([[-rx * 0.42, top - 2], [-rx * 0.2, top - 26], [rx * 0.2, top - 54]], false, 5), ...spline([[rx * 0.26, top - 10], [rx * 0.5, top - 20], [rx * 0.98, top - 30]], false, 5), ...spline([[rx * 0.86, top + 12], [rx + 6, top + 44], [rx + 7, brow + 12]], false, 5), ...tips(rx + 5, -rx - 5, 5, (x, i) => [brow + (i % 2 ? -12 : 8) + Math.abs(x / rx) * 14, brow - 32], -9)], c), bright] };
    default: return { back: [spiky(12, cy + 4)], top: [fringe(rx, top, brow, 5, 6 * (t || 1), c), bright] };
  }
}

function eye([x, y]: Pt, f: FaceSpec, inner: 1 | -1, turn: number, blink: boolean, s: FigureSpec, look: FigureLook): Shape[] {
  const { ink } = look;
  const girl = !!s.lashes;
  const [w, h] = [girl ? 17 : 15.5, girl ? 24 : 18];
  const at = (p: readonly Pt[]): Pt[] => p.map(([a, b]) => [x + a, y + b] as const);
  const wing: Shape[] = girl ? [bar(at([[-inner * (w - 1), -h * 0.34], [-inner * (w + 10), -h * 0.62]]), 5, ink), bar(at([[-inner * w, -h * 0.1], [-inner * (w + 8), -h * 0.2]]), 4, ink)] : [];
  if (blink) return [bar(at([[-w, 3], [0, 9], [w, 3]]), 5.5, ink), ...wing];
  if (f.eyes === "arc") return [bar(at([[-w, 7], [-w * 0.4, -5], [w * 0.4, -5], [w, 7]]), 6.5, ink), ...wing];
  if (f.eyes === "squint") return [bar(at([[-inner * w * 0.9, -10], [inner * w * 0.8, 0], [-inner * w * 0.9, 10]]), 6, ink)];
  const big = f.eyes === "wide" || f.eyes === "pin" ? 1.2 : 1;
  const small = f.eyes === "pin" ? 0.4 : f.eyes === "wide" ? 0.78 : 1;
  const [ew, eh] = [w * (big * 0.5 + 0.5), h * big];
  const [ix, iy] = [turn * 3 + (f.look?.[0] ?? 0), 1 + (f.look?.[1] ?? 0)];
  const [iw, ih] = [ew * 0.68 * small, eh * 0.82 * small];
  const iris = s.eyes ?? "#5a3a8c";
  const open: Shape[] = [
    blob(at([[-ew, -eh * 0.4], [-ew * 0.3, -eh], [ew * 0.4, -eh], [ew, -eh * 0.4], [ew * 0.8, eh * 0.7], [0, eh * 0.96], [-ew * 0.8, eh * 0.7]]), WHITE, { line: 0 }),
    oval(x + ix, y + iy, iw, ih, blend(iris, "#140a2a", 0.4), { line: 0 }), oval(x + ix, y + iy + ih * 0.3, iw * 0.82, ih * 0.62, iris, { line: 0 }), oval(x + ix, y + iy + ih * 0.5, iw * 0.5, ih * 0.3, blend(iris, WHITE, 0.45), { line: 0 }),
    oval(x + ix, y + iy, iw * 0.42, ih * 0.5, "#140a20", { line: 0 }),
    oval(x + ix - iw * 0.34, y + iy - ih * 0.42, iw * 0.42, ih * 0.32, WHITE, { line: 0 }), oval(x + ix + iw * 0.4, y + iy + ih * 0.5, iw * 0.2, ih * 0.16, WHITE, { line: 0 }),
  ];
  if (f.eyes === "half") return [...open, blob(at([[-ew - 2, -eh - 3], [ew + 2, -eh - 3], [ew + 2, -2], [-ew - 2, -2]]), s.skin, { line: 0 }), bar(at([[-ew - 2, -2], [ew + 2, -2]]), 6.5, ink), ...wing];
  return [...open, bar(at([[-ew - 2, -eh * 0.3], [-ew * 0.5, -eh], [ew * 0.5, -eh], [ew + 2, -eh * 0.3]]), girl ? 7.5 : 6.5, ink), bar(at([[-ew * 0.5, eh * 0.97], [ew * 0.5, eh * 0.97]]), 2.6, ink), ...wing];
}

function mouth(kind: FaceSpec["mouth"], x: number, y: number, look: FigureLook): Shape[] {
  const { ink, mouth: red } = look;
  const line = (p: readonly Pt[], w = 4): Shape => bar(p.map(([a, b]) => [x + a, y + b] as const), w, ink);
  switch (kind) {
    case "grin": return [blob([[x - 19, y - 7], [x, y - 4], [x + 19, y - 7], [x + 11, y + 13], [x, y + 18], [x - 11, y + 13]], red, { line: 0.7 }), box(x - 12, y - 6, 24, 5, WHITE, { line: 0 })];
    case "big_o": return [blob([[x - 12, y - 8], [x + 12, y - 8], [x + 15, y + 14], [x, y + 22], [x - 15, y + 14]], red, { line: 0.7 }), oval(x, y + 14, 8, 5, "#ff8f9c", { line: 0 })];
    case "small_o": return [oval(x, y + 3, 6, 8, red, { line: 0.6 })];
    case "smile": return [line([[-13, -3], [0, 4], [13, -3]])];
    case "frown": return [line([[-12, 6], [0, -2], [12, 6]])];
    case "smirk": return [line([[-9, 3], [2, 3], [14, -5]])];
    case "purse": return [line([[-2, 0], [9, -1]])];
    default: return [line([[-9, 0], [9, 0]])];
  }
}

export function animeHead(s: FigureSpec, look: FigureLook, st: FigureState): Head {
  const turn = st.look ?? st.facing;
  const f = st.g.face;
  const rx = 63 * (s.headW ?? 1);
  const ry = 76 * (s.headH ?? 1);
  const cy = NECK_Y + 10 - ry;
  const fx = turn * 11;
  const locks = hair(s, rx, ry, cy, turn);
  const ey = cy + ry * 0.2;
  const eyes: [Pt, 1 | -1][] = ([-1, 1] as const).map((k) => [[fx + k * rx * 0.45 * (k === turn ? 0.84 : 1), ey], k === -1 ? 1 : -1]);
  const [mx, my] = [fx + turn * 3, cy + ry * 0.66];
  const brows = eyes.map(([[x], inner], i) => {
    const y = ey - 35 - f.brow[i]!;
    return bar([[x + inner * 13, y - f.tilt], [x - inner * 2, y - 4], [x - inner * 15, y + 2 + f.tilt]], s.lashes ? 4 : 6.5, blend(s.hair, "#1a1030", 0.45));
  });
  const blush = f.blush ? ([-1, 1] as const).flatMap((k) => [oval(fx + k * rx * 0.6, cy + ry * 0.5, 14, 7, look.blush, { line: 0 }), ...[-6, 0, 6].map((d) => bar([[fx + k * rx * 0.6 + d - 2, cy + ry * 0.5 + 4], [fx + k * rx * 0.6 + d + 2, cy + ry * 0.5 - 4]], 2, look.nose))]) : [];
  const n = turn || 1;
  const face: Shape[] = [...blush, bar([[fx + n * 5, cy + ry * 0.4], [fx + n * 8, cy + ry * 0.47], [fx + n * 3, cy + ry * 0.49]], 3, look.nose), ...eyes.flatMap(([at, inner]) => eye(at, f, inner, turn, st.g.blink, s, look)), ...brows, ...mouth(f.mouth, mx, my, look)];
  const glasses: Shape[] = s.glasses ? [...eyes.map(([[x, y]]): Shape => ({ p: [...ellipse(x, y, 25, 25, 28), [x + 25, y], ...ellipse(x, y, 21, 21, 28).reverse(), [x + 21, y]], c: look.ink, line: 0 })), bar([[eyes[0]![0][0] + 24, ey], [eyes[1]![0][0] - 24, ey]], 4, look.ink)] : [];
  const skull = blob([[-rx, cy - ry * 0.16], [-rx * 0.8, cy - ry * 0.78], [0, cy - ry], [rx * 0.8, cy - ry * 0.78], [rx, cy - ry * 0.16], [rx * 0.9, cy + ry * 0.36], [rx * 0.44, cy + ry * 0.82], [fx * 0.5, cy + ry * 1.0], [-rx * 0.44, cy + ry * 0.82], [-rx * 0.9, cy + ry * 0.36]], s.skin);
  const covered = s.hairStyle === "bob" || s.hairStyle === "long";
  const hangs = s.hairStyle === "long" || s.hairStyle === "pony";
  return {
    ...(hangs ? { behind: locks.back } : {}),
    eyes: eyes.map(([p]) => p),
    at: { x: 0, y: cy, kx: rx / 100, ky: ry / 125 },
    face: [...face, ...glasses],
    shapes: [
      ...(hangs ? [] : locks.back), ...(covered ? [] : [-1, 1].filter((k) => k !== turn).map((k) => oval(k * rx, cy + 12, 9, 15, s.skin))), skull,
      ...(s.beard ? [blob([[-rx * 0.94, cy + ry * 0.24], [-rx * 0.56, cy + ry * 0.5], [0, cy + ry * 0.48], [rx * 0.56, cy + ry * 0.5], [rx * 0.94, cy + ry * 0.24], [rx * 0.56, cy + ry * 0.86], [0, cy + ry * 1.12], [-rx * 0.56, cy + ry * 0.86]], s.hair, { line: 0.6 })] : []),
      ...face,
      ...(s.moustache ? [blob([[fx - 26, my - 3], [fx - 10, my - 15], [fx, my - 11], [fx + 10, my - 15], [fx + 26, my - 3], [fx, my - 5]], s.hair, { line: 0.4 })] : []),
      ...locks.top, ...glasses, ...(s.hat ? hat(s, rx, cy - ry, turn) : []),
    ],
  };
}
