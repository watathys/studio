// What a hand adds to the papers: red pencil, yellow marker, tape, pins, string.
import { clamp01, noise1 } from '../core/util';
import { at, curve, ellipse, fill, line, part, polar, type C2, type P } from '../flat/pen';
import { sway } from '../flat/view';
import { INK } from './paper';

/** A line of grease pencil that is being drawn: k 0 to 1. */
export function pencil(c: C2, pts: readonly P[], k: number, o: { color?: string; w?: number; seed?: number } = {}): void {
  if (k <= 0) return; const { color = INK.red, w = 9, seed = 1 } = o, path = part(pts, 0, clamp01(k));
  c.save(); c.lineCap = 'round';
  for (const [d, a, m] of [[0, 0.95, 1], [2.2, 0.5, 0.5], [-2, 0.45, 0.45]] as const) { c.globalAlpha = a; line(c, path.map((p, i) => [p[0] + d + noise1(i * 0.31, seed) * 1.8, p[1] + d * 0.6 + noise1(i * 0.37, seed + 4) * 1.8] as P), color, w * m, { round: true }); }
  c.restore();
}
/** a ring drawn round a thing, a little more than once */
export function ring(c: C2, x: number, y: number, rx: number, ry: number, k: number, o: { color?: string; w?: number; seed?: number } = {}): void {
  const s = o.seed ?? 1, pts = Array.from({ length: 90 }, (_, i) => { const u = i / 89, a = -2.1 + u * 7.0, r = 1 + 0.09 * u + 0.035 * noise1(i / 14, s); return [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r] as P; }); pencil(c, pts, k, { w: 10, ...o });
}
/** an arrow with a bend (px to the left of its way) */
export function arrow(c: C2, a: P, b: P, bend: number, k: number, o: { color?: string; w?: number } = {}): void {
  const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q: P = [m[0] + ((b[1] - a[1]) / d) * bend, m[1] - ((b[0] - a[0]) / d) * bend], path = curve([a, q, b]); pencil(c, path, k / 0.75, o);
  if (k > 0.75) { const e = Math.atan2(b[1] - q[1], b[0] - q[0]), h = clamp01((k - 0.75) / 0.25); for (const s of [-1, 1]) pencil(c, [b, polar(b, e + Math.PI + s * 0.5, 46)], h, o); }
}
/** crosses out, or underlines: a quick stroke from left to right */
export const stroke = (c: C2, x: number, y: number, w: number, k: number, o: { color?: string; w?: number; rise?: number; seed?: number } = {}): void => pencil(c, Array.from({ length: 30 }, (_, i) => [x + (i / 29) * w, y - (i / 29) * (o.rise ?? w * 0.03) + noise1(i / 6, o.seed ?? 2) * 5] as P), k, { w: 11, ...o });
/** yellow marker over printed words: x, y is the left top of the words */
export function marker(c: C2, x: number, y: number, w: number, h: number, k: number, color: string = INK.yellow): void {
  if (k <= 0) return; const e = x + w * clamp01(k), top: P[] = [], low: P[] = []; for (let i = 0; i <= 20; i++) { const u = x - 8 + ((e + 8 - x) * i) / 20; top.push([u, y + noise1(i / 4, 3) * 4]); low.push([u, y + h + noise1(i / 4, 9) * 4]); }
  c.save(); c.globalCompositeOperation = 'multiply'; fill(c, [...top, [e + 7, y + h * 0.5], ...low.reverse()], color); c.restore();
}
export function tape(c: C2, x: number, y: number, w: number, rot: number, h = 44): void { at(c, x, y, { rot }, () => { const z: P[] = []; for (let i = 0; i <= 8; i++) z.push([-w / 2 + (i % 2) * 6, -h / 2 + (i * h) / 8]); const r = z.map(([a, b]) => [-a, b] as P).reverse(); c.save(); c.shadowColor = 'rgba(12,8,6,0.35)'; c.shadowBlur = 6; c.shadowOffsetY = 3; fill(c, [...z, ...r], 'rgba(238,220,160,0.82)'); c.restore(); fill(c, [[-w / 2 + 8, -h * 0.32], [w / 2 - 8, -h * 0.32], [w / 2 - 8, -h * 0.12], [-w / 2 + 8, -h * 0.12]], 'rgba(255,255,255,0.22)'); }); }
export function pin(c: C2, x: number, y: number, r = 15, color: string = INK.red): void { fill(c, ellipse(x + r * 0.5, y + r * 0.9, r, r * 0.8), 'rgba(12,8,6,0.4)'); fill(c, ellipse(x, y, r, r), color); fill(c, ellipse(x - r * 0.3, y - r * 0.35, r * 0.34, r * 0.26), 'rgba(255,255,255,0.75)'); }
/** a red thread from pin to pin, that gets longer with k */
export function thread(c: C2, pts: readonly P[], k: number, o: { color?: string; w?: number } = {}): void { if (k <= 0) return; const p = part(pts, 0, clamp01(k)); line(c, p.map(([x, y]) => [x + 3, y + 8] as P), 'rgba(12,8,6,0.35)', (o.w ?? 5) + 1, { round: true }); line(c, p, o.color ?? INK.red, o.w ?? 5, { round: true }); }
/** a burst of paper behind a thing */
export function burst(c: C2, x: number, y: number, r: number, t: number, color: string = INK.orange, points = 14): void { for (const [k, col] of [[1.12, INK.white], [1, color]] as const) { const p: P[] = Array.from({ length: points * 2 }, (_, i) => { const a = (i / (points * 2)) * 6.2832 + sway(3, t, 0.04), q = (i % 2 ? 0.52 : 1) * r * k; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }); c.save(); if (k > 1) { c.shadowColor = 'rgba(12,8,6,0.5)'; c.shadowBlur = 18; c.shadowOffsetY = 10; } fill(c, p, col); c.restore(); } }
