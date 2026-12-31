// Cut paper: a drawing or a photograph is printed, cut out with a white edge and given its shadow, and becomes one piece that
// can be laid down, turned and moved. Also: paper torn by hand. For every style that is made of cut paper.
import { hash1, noise1 } from '../core/util';
import type { C2, P } from './pen';

export type Print =
  | 'plain'   // as it was drawn
  | 'dots'    // black and white, in newspaper dots
  | 'grey';   // black and white, a fine print
export interface CutStyle {
  print?: Print;
  /** width of the white edge in px; 0 is none */
  edge?: number;
  edgeColor?: string;
  /** how high it lies: the shadow. 0 is none */
  lift?: number;
  /** size of the newspaper dots */
  dot?: number;
  /** paper and ink of the print */
  paper?: readonly [number, number, number];
  ink?: readonly [number, number, number];
  /** canvas px for one px of the picture */
  res?: number;
  /** for what changes (people, clocks): its state in words. It is made anew when that is another one; without it, it is made once under its key */
  live?: string;
  /** drawn over the print, in full colour: a tie, a stamp */
  after?: (c: C2) => void;
}
export interface Piece { can: HTMLCanvasElement; /** the canvas's left top corner and size, in the piece's own px */ x: number; y: number; w: number; h: number }

const canvas = (w: number, h: number, old?: HTMLCanvasElement): HTMLCanvasElement => { const c = old ?? document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const lum = (d: Uint8ClampedArray, i: number): number => (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;

/** Black and white print, in place. `cell` in canvas px: the distance of the dots; 0 is a fine print without dots; what is more see-through than `solid` stays as it is. */
export function printed(c: C2, w: number, h: number, cell: number, paper: readonly [number, number, number], ink: readonly [number, number, number], solid = 8): void {
  const img = c.getImageData(0, 0, w, h), d = img.data;
  // how grey the picture is round each dot: a small soft copy
  const q = Math.max(2, cell * 0.7), sw = Math.max(1, Math.ceil(w / q)), sh = Math.max(1, Math.ceil(h / q)), small = canvas(sw, sh), sc = small.getContext('2d', { willReadFrequently: true })!;
  if (cell) { sc.fillStyle = '#ffffff'; sc.fillRect(0, 0, sw, sh); sc.imageSmoothingQuality = 'high'; sc.drawImage(c.canvas, 0, 0, w, h, 0, 0, sw, sh); }
  const s = cell ? sc.getImageData(0, 0, sw, sh).data : null, R = Math.SQRT1_2;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    if (d[i + 3] < solid) continue;
    const g = lum(d, i); let dark = 1 - g;
    if (s) {
      const u = (x + y) * R / cell, v = (y - x) * R / cell, cu = Math.floor(u) + 0.5, cv = Math.floor(v) + 0.5, px = (cu - cv) * R * cell, py = (cu + cv) * R * cell;
      const sx = Math.min(sw - 1, Math.max(0, Math.floor(px / q))), sy = Math.min(sh - 1, Math.max(0, Math.floor(py / q))), soft = lum(s, (sy * sw + sx) * 4);
      const r = Math.sqrt(Math.max(0, 1 - soft ** 0.8)) * 0.74, far = Math.hypot(u - cu, v - cv), dot = Math.min(1, Math.max(0, (r - far) * cell * 0.9 + 0.5));
      // what is nearly black stays sharp, so eyes and letters can be read
      const deep = Math.min(1, Math.max(0, (0.3 - g) / 0.16)), k = 0.24 + 0.56 * deep; dark = dot * (1 - k) + dark * k;
    } else dark = Math.min(1, Math.max(0, (dark - 0.5) * 1.18 + 0.5));
    for (let n = 0; n < 3; n++) d[i + n] = paper[n] + (ink[n] - paper[n]) * dark;
  }
  c.putImageData(img, 0, 0);
}
/** The shape of a drawing in one colour, `px` wider on all sides, cut a little unevenly. */
function edged(src: HTMLCanvasElement, px: number, color: string): HTMLCanvasElement {
  const flat = canvas(src.width, src.height), f = flat.getContext('2d')!; f.drawImage(src, 0, 0); f.globalCompositeOperation = 'source-in'; f.fillStyle = color; f.fillRect(0, 0, flat.width, flat.height);
  const out = canvas(src.width, src.height), o = out.getContext('2d')!;
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.2832, r = px * (0.84 + 0.22 * noise1(i * 0.9, 3)); o.drawImage(flat, Math.cos(a) * r, Math.sin(a) * r); }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832; o.drawImage(flat, Math.cos(a) * px * 0.5, Math.sin(a) * px * 0.5); }
  return out;
}

const made = new Map<string, Piece & { live?: string }>(), PAPER = [238, 230, 212] as const, INK = [24, 22, 26] as const;
/** One piece of paper. `draw` draws it round its own (0, 0); `box` is [left, top, right, bottom] of the drawing. The key is its name: made once, or when `live` changes. */
export function piece(key: string, box: readonly [number, number, number, number], draw: (c: C2) => void, o: CutStyle = {}): Piece {
  const old = made.get(key); if (old && old.live === o.live) return old;
  const { print = 'plain', edge = 11, edgeColor = '#f3eee1', lift = 12, dot = 7.4, paper = PAPER, ink = INK, res = 1.34 } = o;
  const pad = edge + lift * 2.6 + 4, x = box[0] - pad, y = box[1] - pad, w = box[2] - box[0] + pad * 2, h = box[3] - box[1] + pad * 2;
  const art = canvas(w * res, h * res), a = art.getContext('2d', { willReadFrequently: print !== 'plain' })!;
  a.setTransform(res, 0, 0, res, -x * res, -y * res); draw(a); a.setTransform(1, 0, 0, 1, 0, 0);
  if (print !== 'plain') printed(a, art.width, art.height, print === 'dots' ? dot * res : 0, paper, ink);
  if (o.after) { a.setTransform(res, 0, 0, res, -x * res, -y * res); o.after(a); }
  const can = canvas(w * res, h * res, old?.can), c = can.getContext('2d')!, under = edge ? edged(art, edge * res, edgeColor) : art;
  if (lift) { c.save(); c.shadowColor = 'rgba(12,8,6,0.55)'; c.shadowBlur = lift * 1.7 * res; c.shadowOffsetX = lift * 0.25 * res; c.shadowOffsetY = lift * res; c.drawImage(under, 0, 0); c.restore(); } else if (edge) c.drawImage(under, 0, 0);
  if (edge || !lift) c.drawImage(art, 0, 0);
  const p = { can, x, y, w, h, live: o.live }; made.set(key, p); return p;
}
export interface Lay { rot?: number; s?: number; sx?: number; sy?: number; a?: number }
/** lays a piece on the page with its own (0, 0) at (x, y) */
export function lay(c: C2, p: Piece, x: number, y: number, o: Lay = {}): void {
  c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale((o.s ?? 1) * (o.sx ?? 1), (o.s ?? 1) * (o.sy ?? 1)); if (o.a !== undefined) c.globalAlpha *= o.a;
  c.imageSmoothingQuality = 'high'; c.drawImage(p.can, p.x, p.y, p.w, p.h); c.restore();
}

/** [how long the waves are, how deep] in px: a tear has big bites, small bites and fibres */
const TEAR = [[300, 70], [90, 30], [26, 11], [8, 5]] as const;
/** a torn line from x0 to x1 at height y; `deep` 1 is a tear across the page, 0.3 a small scrap */
export const tornLine = (x0: number, x1: number, y: number, seed: number, deep = 1): P[] => {
  const n = Math.max(2, Math.ceil(Math.abs(x1 - x0) / 6));
  return Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return [x, y + TEAR.reduce((v, [w, d], j) => v + noise1(x / w + j * 7.1, seed + j * 13) * d, 0) * deep + (hash1(i * 1.7 + seed) - 0.5) * 3 * deep] as P; });
};
