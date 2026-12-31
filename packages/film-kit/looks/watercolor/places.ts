// The land: skies, hills, water and trees, each in a few big washes. Everything is wider than the page, so the camera may drift.
import { lerp, noise1 } from '../core/util';
import { brush, curve, down, ellipse, type C2, type P } from '../flat/pen';
import { drops, pencil, stroke, wash } from './brush';

/** the sky from the top of the page to y; colours from top to bottom */
export function sky(c: C2, y: number, ...colors: string[]): void {
  c.save(); c.fillStyle = down(c, -40, y, ...colors.map((v, i) => [i / (colors.length - 1), v] as [number, string])); c.globalAlpha = 0.92; c.fillRect(-300, -60, 1700, y + 160); c.restore();
}
/** a loose cloud: unpainted paper, softened */
export function cloud(c: C2, x: number, y: number, w: number, o: { color?: string; a?: number; seed?: number } = {}): void {
  const s = o.seed ?? 1;
  for (let i = 0; i < 6; i++) wash(c, ellipse(x + (i - 2.5) * w * 0.17, y - Math.abs(noise1(i * 1.7, s)) * w * 0.13, w * (0.13 + 0.05 * noise1(i, s + 4)), w * 0.075, 0, 12), o.color ?? '#fffaf0', { a: (o.a ?? 0.75) * 0.7, wet: w * 0.03, over: true, seed: i });
}
export function moon(c: C2, x: number, y: number, r: number, color = '#fff6d8'): void {
  wash(c, ellipse(x, y, r * 2.4), color, { a: 0.35, wet: r * 0.7, over: true });
  wash(c, ellipse(x, y, r), color, { a: 1, over: true });
}
/** a great old tree. (x, y) is its foot; sway in px at the top */
export function tree(c: C2, ink: C2, x: number, y: number, h: number, colors: readonly string[], o: { sway?: number; seed?: number; bark?: string; k?: number; ground?: string } = {}): void {
  const { sway = 0, seed = 1, bark = '#6a5148', k = 1 } = o, top = (u: number) => sway * u * u;
  const limb = (pts: P[], w: number) => { c.save(); brush(c, curve(pts.map(([a, b]) => [x + a * h + top(b), y - b * h] as P)), bark, (u) => w * h * (1 - 0.88 * u ** 0.8)); c.restore(); };
  limb([[-0.03, -0.02], [-0.008, 0.12], [0.012, 0.3], [-0.004, 0.55], [-0.05, 0.8]], 0.1); limb([[0.06, -0.02], [0.02, 0.07], [0.006, 0.2]], 0.045); limb([[-0.09, -0.015], [-0.035, 0.05], [-0.006, 0.18]], 0.04);
  limb([[0.006, 0.27], [0.1, 0.42], [0.25, 0.54], [0.33, 0.66]], 0.05); limb([[0, 0.3], [-0.1, 0.43], [-0.25, 0.51], [-0.34, 0.62]], 0.05); limb([[0, 0.42], [0.06, 0.58], [0.12, 0.78]], 0.036); limb([[-0.14, 0.45], [-0.17, 0.58], [-0.15, 0.7]], 0.022); limb([[0.14, 0.45], [0.2, 0.62], [0.19, 0.74]], 0.022);
  wash(c, ellipse(x, y + h * 0.022, h * 0.17, h * 0.046, 0, 16), o.ground ?? '#d9c46a', { a: 1, over: true });
  const crowns: [number, number, number][] = [[-0.3, 0.6, 0.13], [0.3, 0.63, 0.13], [0.02, 0.6, 0.14], [-0.17, 0.72, 0.15], [0.17, 0.74, 0.15], [0, 0.8, 0.17], [-0.1, 0.92, 0.12], [0.12, 0.93, 0.11]];
  crowns.forEach(([a, b, r], i) => {
    const cx = x + a * h + top(b), cy = y - b * h;
    wash(c, ellipse(cx, cy, r * h * 1.12, r * h * 0.86, 0, 26).map((p, n) => [p[0] + noise1(n * 1.3, seed + i) * h * 0.03, p[1] + noise1(n * 1.7, seed + i + 9) * h * 0.03] as P), colors[i % colors.length], { a: 0.5, seed: i });
    drops(c, cx, cy, r * h * 1.4, r * h * 1.12, Math.round(42 * k), colors, h * 0.012, { seed: seed * 10 + i, a: 0.55 });
  });
  pencil(ink, [[x - h * 0.03, y - h * 0.02], [x - h * 0.012, y - h * 0.15], [x + h * 0.004 + top(0.3), y - h * 0.3]], 2.5, { a: 0.4 });
}
/** round bushes or far trees along a line */
export function wood(c: C2, top: readonly P[], every: number, h: number, colors: readonly string[], seed = 1): void {
  for (let x = top[0][0]; x < top[top.length - 1][0]; x += every) {
    const i = Math.round(((x - top[0][0]) / (top[top.length - 1][0] - top[0][0])) * (top.length - 1)), r = h * (0.7 + 0.45 * noise1(x / 90, seed));
    wash(c, ellipse(x, top[i][1] - r * 0.55, r * 0.5, r * 0.75, 0, 10), colors[i % colors.length], { a: 0.6, seed: i });
  }
}
/** still water from y0 to y1 with bands of light; t moves them */
export function water(c: C2, y0: number, y1: number, colors: readonly [string, string], t: number): void {
  c.save(); c.globalAlpha = 0.9; c.fillStyle = down(c, y0, y1, [0, colors[0]], [1, colors[1]]); c.fillRect(-300, y0, 1700, y1 - y0); c.restore();
  for (let i = 0; i < 16; i++) { const y = lerp(y0 + 14, y1, (i / 16) ** 1.5), x = 540 + noise1(i * 3.1, 2) * 620 + Math.sin(t * 0.5 + i) * 26, w = 60 + i * 16; stroke(c, [[x - w, y], [x, y + 4], [x + w, y]], '#fffdf4', 4 + i * 0.7, { a: 0.42, min: 0.1, over: true }); }
}
