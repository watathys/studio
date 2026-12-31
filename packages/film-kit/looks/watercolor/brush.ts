// The brush: washes laid over each other like glass (every wash darkens what is under it), and a soft pencil.
import { clamp01, hash1, lerp, noise1, rng } from '../core/util';
import { brush, curve, fill, line, shaky, swell, type C2, type P } from '../flat/pen';

export const PENCIL = '#5b5566';
/** a wash with an edge; `wet` px makes it run out softly instead */
export function wash(c: C2, pts: readonly P[], color: string | CanvasGradient, o: { a?: number; wet?: number; round?: boolean; seed?: number; over?: boolean } = {}): void {
  c.save();
  c.globalAlpha *= o.a ?? 0.8; c.globalCompositeOperation = o.over ? 'source-over' : 'multiply';
  if (o.wet) c.filter = `blur(${o.wet * c.getTransform().a}px)`;
  fill(c, shaky(o.round === false ? pts : curve(pts, true), 5, o.seed ?? 1, 40), color);
  c.restore();
}
/** one stroke of a round brush */
export function stroke(c: C2, pts: readonly P[], color: string, w: number, o: { a?: number; min?: number; over?: boolean } = {}): void {
  c.save(); c.globalAlpha *= o.a ?? 0.85; c.globalCompositeOperation = o.over ? 'source-over' : 'multiply';
  brush(c, curve(pts), color, swell(w, o.min ?? 0.3)); c.restore();
}
export function pencil(c: C2, pts: readonly P[], w = 3, o: { a?: number; closed?: boolean; seed?: number; color?: string } = {}): void {
  c.save(); c.globalAlpha *= o.a ?? 0.75;
  line(c, shaky(curve(pts, o.closed), 1.6, o.seed ?? 1, 22), o.color ?? PENCIL, w, { closed: o.closed }); c.restore();
}
/** drops of paint in an area: leaves, blossom, stars; k 0 to 1 how many have fallen yet */
export function drops(c: C2, x: number, y: number, rx: number, ry: number, n: number, colors: readonly string[], size: number, o: { seed?: number; a?: number; k?: number; over?: boolean } = {}): void {
  const r = rng(o.seed ?? 1);
  c.save(); c.globalAlpha *= o.a ?? 0.7; c.globalCompositeOperation = o.over ? 'source-over' : 'multiply';
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()), s = size * (0.5 + r()), px = x + Math.cos(a) * d * rx, py = y + Math.sin(a) * d * ry, col = colors[Math.floor(r() * colors.length)], k = clamp01((o.k ?? 1) * n - i);
    if (k > 0) { c.beginPath(); c.ellipse(px, py, s * k, s * k * (0.6 + r() * 0.5), r() * 3, 0, Math.PI * 2); c.fillStyle = col; c.fill(); } else { r(); r(); }
  }
  c.restore();
}
/** the top line of a hill from x0 to x1, for `land` */
export const ridge = (y: number, high: number, seed: number, wave = 520, x0 = -200, x1 = 1280): P[] =>
  Array.from({ length: 41 }, (_, i) => { const x = lerp(x0, x1, i / 40); return [x, y + noise1(x / wave, seed) * high + noise1(x / (wave * 0.31), seed + 3) * high * 0.22] as P; });
/** the ground under a ridge */
export const under = (top: readonly P[], bottom = 2100): P[] => [...top, [top[top.length - 1][0], bottom], [top[0][0], bottom]];
export const yOn = (top: readonly P[], x: number): number => {
  const i = Math.max(1, top.findIndex((p) => p[0] >= x)), a = top[i - 1], b = top[i] ?? a;
  return lerp(a[1], b[1], clamp01((x - a[0]) / (b[0] - a[0] || 1)));
};
/** short flicks of grass along a line */
export function grass(c: C2, top: readonly P[], h: number, n: number, color: string, wind: number, seed = 1): void {
  for (let i = 0; i < n; i++) {
    const p = top[Math.floor(hash1(i + seed * 99) * top.length)], x = p[0] + hash1(i * 3 + seed) * 36, g = h * (0.5 + hash1(i * 7 + seed)), b = (hash1(i * 5 + seed) - 0.4) * h * 0.5 + wind * g * 0.35;
    stroke(c, [[x, p[1] + 8], [x + b * 0.3, p[1] - g * 0.5], [x + b, p[1] - g]], color, h * 0.11, { a: 0.6, min: 0.1 });
  }
}
