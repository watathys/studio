// Things the pen draws in a few lines. All take k (0 to 1): how much is drawn yet.
import { clamp01 } from '../core/util';
import { ellipse, polar, type C2, type P } from '../flat/pen';
import { blot, hatch, pen, PAPER, RED, INK } from './pen';

const step = (k: number, i: number, n: number) => clamp01(k * n - i);

/** the red balloon: (x, y) is its middle, r its half width, `lean` tilts it, `end` is where the string goes */
export function balloon(c: C2, x: number, y: number, r: number, end: P, o: { k?: number; lean?: number; seed?: number } = {}): void {
  const { k = 1, lean = 0, seed = 11 } = o, tip = polar([x, y], Math.PI / 2 + lean, r * 1.24);
  pen(c, [tip, [tip[0] + (end[0] - tip[0]) * 0.35 - r * 0.12, tip[1] + (end[1] - tip[1]) * 0.35], [tip[0] + (end[0] - tip[0]) * 0.7 + r * 0.08, tip[1] + (end[1] - tip[1]) * 0.7], end], { w: 6, seed, k, round: true });
  blot(c, [...ellipse(x, y, r, r * 1.14, lean, 26, Math.PI * 0.62, Math.PI * 2.38), tip], RED, { seed });
  blot(c, [polar(tip, Math.PI / 2 + lean - 0.6, r * 0.13), tip, polar(tip, Math.PI / 2 + lean + 0.6, r * 0.13)], RED, { seed, wild: 1 });
  pen(c, ellipse(x, y, r * 0.66, r * 0.8, lean, 10, Math.PI * 1.08, Math.PI * 1.42), { w: r * 0.09, color: '#ffffff', seed: seed + 2, wild: 2 });
}
export function house(c: C2, x: number, y: number, w: number, h: number, o: { k?: number; seed?: number; roof?: number } = {}): void {
  const { k = 1, seed = 1, roof = 0.5 } = o;
  pen(c, [[x, y], [x, y - h], [x + w / 2, y - h - w * roof], [x + w, y - h], [x + w, y]], { w: 9, seed, k: step(k, 0, 2.4) });
  pen(c, [[x + w * 0.56, y], [x + w * 0.56, y - h * 0.46], [x + w * 0.82, y - h * 0.46], [x + w * 0.82, y]], { w: 7, seed: seed + 1, k: step(k, 1, 2.4) });
  pen(c, [[x + w * 0.16, y - h * 0.4], [x + w * 0.16, y - h * 0.74], [x + w * 0.42, y - h * 0.74], [x + w * 0.42, y - h * 0.4], [x + w * 0.16, y - h * 0.4]], { w: 7, seed: seed + 2, k: step(k, 1.2, 2.4) });
}
export function tree(c: C2, x: number, y: number, h: number, o: { k?: number; seed?: number } = {}): void {
  const { k = 1, seed = 1 } = o;
  pen(c, [[x, y], [x + 4, y - h * 0.55]], { w: 10, seed, k: step(k, 0, 2) });
  pen(c, Array.from({ length: 67 }, (_, i) => { const a = i / 66 * Math.PI * 2.05 + 1.6, r = h * (0.25 + 0.05 * Math.abs(Math.sin(a * 3.5))); return [x + Math.cos(a) * r, y - h * 0.74 + Math.sin(a) * r * 0.95] as P; }), { w: 9, seed: seed + 1, k: step(k, 1, 2), round: true });
}
export function cloud(c: C2, x: number, y: number, w: number, o: { k?: number; seed?: number } = {}): void {
  pen(c, Array.from({ length: 81 }, (_, i) => { const a = (i / 80) * Math.PI * 2.02 + Math.PI * 0.6, b = Math.abs(Math.sin(a * 3)); return [x + Math.cos(a) * w * (0.44 + 0.07 * b), y + Math.sin(a) * w * (0.15 + 0.09 * b)] as P; }), { w: 8, round: true, ...o });
}
/** a bird of two strokes; flap -1 to 1 */
export function bird(c: C2, x: number, y: number, s: number, flap: number, seed = 1): void {
  pen(c, [[x - s, y - flap * s * 0.5], [x - s * 0.45, y - s * 0.28], [x, y], [x + s * 0.45, y - s * 0.28], [x + s, y - flap * s * 0.5]], { w: 7, seed, wild: 1.5, round: true });
}
/** a sitting cat, seen from the front; look -1 to 1, tail swings */
export function cat(c: C2, x: number, y: number, h: number, o: { k?: number; look?: P; tail?: number; seed?: number; blink?: boolean; mouth?: 'flat' | 'open' } = {}): void {
  const { k = 1, look = [0, 0], tail = 0, seed = 60 } = o, w = h * 0.02 + 5, r = h * 0.25, hy = y - h * 0.72;
  pen(c, [[x + h * 0.2, y - 4], [x + h * 0.46, y - h * 0.02], [x + h * (0.5 + tail * 0.1), y - h * 0.24], [x + h * (0.42 + tail * 0.2), y - h * 0.4]], { w, seed, k: step(k, 1, 2), round: true });
  const body: P[] = [[x - h * 0.13, hy + r * 0.7], [x - h * 0.24, y - h * 0.2], [x - h * 0.2, y], [x + h * 0.2, y], [x + h * 0.24, y - h * 0.2], [x + h * 0.13, hy + r * 0.7]];
  if (k > 0.5) blot(c, body, PAPER, { seed, wild: 1 });
  pen(c, body, { w, seed: seed + 1, k: step(k, 0.6, 2), round: true });
  const head: P[] = [[x - r, hy + r * 0.1], [x - r * 0.92, hy - r * 1.25], [x - r * 0.4, hy - r * 0.72], [x + r * 0.4, hy - r * 0.72], [x + r * 0.92, hy - r * 1.25], [x + r, hy + r * 0.1], [x + r * 0.55, hy + r * 0.78], [x - r * 0.55, hy + r * 0.78], [x - r, hy + r * 0.1]];
  if (k > 0.4) blot(c, head, PAPER, { seed, wild: 1 });
  pen(c, head, { w, seed: seed + 2, k: step(k, 0, 2), wild: 2 });
  if (k < 0.7) return;
  for (const s of [-1, 1]) {
    const ex = x + s * r * 0.42 + look[0] * r * 0.2, ey = hy - r * 0.08 + look[1] * r * 0.2;
    if (o.blink) pen(c, [[ex - r * 0.16, ey], [ex + r * 0.16, ey]], { w: w * 0.8, seed, wild: 1 });
    else blot(c, ellipse(ex, ey, r * 0.1, r * 0.17), INK, { seed, wild: 0.6 });
    for (const d of [-0.12, 0.1]) pen(c, [[x + s * r * 0.45, hy + r * (0.34 + d * 0.4)], [x + s * r * 1.3, hy + r * (0.3 + d)]], { w: 4, seed: seed + 7, wild: 1.5 });
  }
  if (o.mouth === 'open') blot(c, ellipse(x, hy + r * 0.46, r * 0.14, r * 0.2), INK, { seed, wild: 1 });
  else pen(c, [[x - r * 0.2, hy + r * 0.44], [x, hy + r * 0.32], [x + r * 0.2, hy + r * 0.44]], { w: w * 0.7, seed, wild: 1 });
}
/** a quick puff of lines round a place: a bump, a pop, a surprise. k 0 to 1 is its life */
export function burst(c: C2, x: number, y: number, r: number, k: number, o: { n?: number; seed?: number; color?: string } = {}): void {
  const { n = 9, seed = 4, color = INK } = o;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + seed; pen(c, [polar([x, y], a, r * (0.5 + k * 0.4)), polar([x, y], a, r * (0.5 + k * 0.4) + r * 0.5)], { w: 8, seed: seed + i, color, from: k * 0.9, k: clamp01(k * 3), wild: 1.5 }); }
}
export { hatch };
