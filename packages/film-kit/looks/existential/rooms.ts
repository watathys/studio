// The rooms: far too big. Walls of pigeonholes, stairs to nowhere, a window as tall as a church. Each cell takes its own light.
import { clamp01, hash1, lerp, noise1 } from '../core/util';
import { alpha, fill, line, type C2 } from '../flat/pen';
import { face, lit, see, under, type Eye, type Lamp, type V } from './space';

const STONE = '#c9bda8';
/** the floor as big tiles, x0..x1, z0..z1 */
export function floor(c: C2, e: Eye, l: Lamp, o: { x0?: number; x1?: number; z0?: number; z1?: number; y?: number; tile?: number; color?: string } = {}): void {
  const { x0 = -6, x1 = 6, z0 = -1, z1 = 34, y = 0, tile = 1, color = STONE } = o;
  for (let z = z1 - tile; z >= z0; z -= tile) for (let x = x0; x < x1; x += tile) { const v: V = [x + tile / 2, y, z + tile / 2], dark = 0.8 + 0.2 * hash1(x * 7 + z * 13); face(c, e, [[x, y, z], [x + tile, y, z], [x + tile, y, z + tile], [x, y, z + tile]], under(color, lit(l, v, [0, 1, 0]) * dark * (((x + z) / tile) % 2 ? 1 : 0.86))); }
}
/** a wall of pigeonholes, each with letters in it. side -1 the left wall, 1 the right, 0 the far one (then `at` is its z) */
export function shelves(c: C2, e: Eye, l: Lamp, o: { side: -1 | 0 | 1; at: number; from: number; to: number; high?: number; w?: number; h?: number; color?: string; paper?: string }): void {
  const { side, at, from, to, high = 26, w = 0.9, h = 0.62, color = '#a58a68', paper = '#efe3c8' } = o, n: V = side ? [-side, 0, 0] : [0, 0, -1], deep = 0.34;
  const put = (u: number, y: number, d: number): V => (side ? [at + side * d, y, u] : [u, y, at + d]);
  const cols = Math.round((to - from) / w), rows = Math.round(high / h);
  for (let i = cols - 1; i >= 0; i--) for (let j = 0; j < rows; j++) {
    const u = from + i * w, y = j * h, m = put(u + w / 2, y + h / 2, 0), s = see(e, m); if (s.z < 0.4 || s.p[1] < -260 || s.p[1] > 2200 || s.p[0] < -500 || s.p[0] > 1580) continue;
    const k = lit(l, m, n), b = 0.06; face(c, e, [put(u, y, 0), put(u + w, y, 0), put(u + w, y + h, 0), put(u, y + h, 0)], under(color, k * (0.85 + 0.25 * hash1(i * 31 + j))));
    face(c, e, [put(u + b, y + b, 0), put(u + w - b, y + b, 0), put(u + w - b, y + h - b, 0), put(u + b, y + h - b, 0)], under('#2c241d', k * 0.9));
    if (s.s < 16) continue;
    // letters stand and lean in the hole
    const count = Math.floor(hash1(i * 17 + j * 5) * 6), top = lerp(0.5, 0.86, hash1(i + j * 11));
    for (let q = 0; q < count; q++) { const a = u + b + (q / 6 + 0.04) * (w - 2 * b), t = y + b + (h - 2 * b) * (top - 0.16 * hash1(q + i * 3)), lean = 0.05 * (hash1(q * 9 + j) - 0.3); face(c, e, [put(a, y + b, deep * 0.2), put(a + 0.085, y + b, deep * 0.2), put(a + 0.085 + lean, t, deep * 0.2), put(a + lean, t, deep * 0.2)], under(paper, k * (0.8 + 0.4 * hash1(q + j * 3)))); }
  }
}
/** a flight of stairs that climbs away from us; steps from (x, y, z), `n` of them */
export function stairs(c: C2, e: Eye, l: Lamp, o: { x: number; z: number; w: number; n: number; rise?: number; run?: number; y?: number; color?: string }): void {
  const { x, z, w, n, rise = 0.19, run = 0.34, y = 0, color = STONE } = o;
  for (let i = n - 1; i >= 0; i--) { const y0 = y + i * rise, z0 = z + i * run, a = x - w / 2, b = x + w / 2; face(c, e, [[a, y0 + rise, z0], [b, y0 + rise, z0], [b, y0 + rise, z0 + run], [a, y0 + rise, z0 + run]], under(color, lit(l, [x, y0 + rise, z0 + run / 2], [0, 1, 0]))); face(c, e, [[a, y0, z0], [b, y0, z0], [b, y0 + rise, z0], [a, y0 + rise, z0]], under(color, lit(l, [x, y0 + rise / 2, z0], [0, 0, -1]) * 0.55)); }
}
/** a plain wall in the back, in big stones; a doorway in it may be open (0 to 1), with light behind */
export function farWall(c: C2, e: Eye, l: Lamp, o: { z: number; x0?: number; x1?: number; high?: number; block?: number; color?: string }): void {
  const { z, x0 = -12, x1 = 12, high = 24, block = 1.5, color = '#8f98a8' } = o;
  for (let y = 0; y < high; y += block / 2) for (let x = x0 - (Math.round(y / (block / 2)) % 2 ? block / 2 : 0); x < x1; x += block) face(c, e, [[x, y, z], [x + block, y, z], [x + block, y + block / 2, z], [x, y + block / 2, z]], under(color, lit(l, [x + block / 2, y + block / 4, z], [0, 0, -1]) * (0.84 + 0.24 * hash1(x * 5 + y * 19))));
}
export function doorway(c: C2, air: C2, e: Eye, o: { x: number; y: number; z: number; w: number; h: number; open: number; color?: string }): void {
  const { x, y, z, w, h, open, color = '#ffd9a0' } = o, half = (w / 2) * open; if (half <= 0.001) return;
  const q: V[] = [[x - half, y, z - 0.02], [x + half, y, z - 0.02], [x + half, y + h, z - 0.02], [x - half, y + h, z - 0.02]]; face(c, e, q, color); fill(air, q.map((v) => see(e, v).p), alpha(color, 0.75));
  const a = see(e, [x - half, y, z]), b = see(e, [x + half, y, z]), f = [see(e, [x + half * 2.6, 0, z - 11]), see(e, [x - half * 2.6, 0, z - 11])], g = air.createLinearGradient(0, a.p[1], 0, f[0].p[1]); g.addColorStop(0, alpha(color, 0.5 * open)); g.addColorStop(1, alpha(color, 0)); fill(air, [a.p, b.p, f[0].p, f[1].p], g);
}
/** a letter that falls or lies: turned in the air by its own time */
export function letter(c: C2, e: Eye, l: Lamp, v: V, turn: number, s = 0.17, color = '#f5ead0', glow = 0): void {
  const a = Math.cos(turn), b = Math.sin(turn * 0.7) * 0.6, up: V = [b * 0.4, 0.66 * Math.abs(Math.cos(turn * 0.6)) + 0.12, b], side: V = [a, b * 0.5, Math.sin(turn) * 0.7], k = Math.min(1, Math.max(glow, lit(l, v, [0, 0.4, -0.9]) * 1.5)), p = (x: number, y: number): V => [v[0] + side[0] * x * s + up[0] * y * s, v[1] + side[1] * x * s + up[1] * y * s, v[2] + side[2] * x * s + up[2] * y * s];
  face(c, e, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], under(color, k)); const m = see(e, v); if (m.s * s > 7) line(c, [p(-1, 1), p(0, 0), p(1, 1)].map((q) => see(e, q).p), under('#8a7452', k), Math.max(1, m.s * s * 0.07));
}
/** many letters that fall like slow snow through a shaft */
export function snowOfLetters(c: C2, e: Eye, l: Lamp, t: number, o: { n?: number; r?: number; x?: number; z?: number; high?: number; speed?: number; floor?: number } = {}): void {
  const { n = 60, r = 4, x = 0, z = 8, high = 24, speed = 0.55, floor: f = 0.04 } = o;
  const all = Array.from({ length: n }, (_, i) => { const u = (hash1(i * 7) + (t * speed * (0.7 + 0.6 * hash1(i * 3))) / high) % 1; return { v: [x + (hash1(i) - 0.5) * 2 * r + 0.5 * noise1(t * 0.5 + i, 3), lerp(high, f, u), z + (hash1(i * 5) - 0.5) * 2 * r] as V, a: t * (0.6 + hash1(i * 11)) + i }; });
  all.sort((p, q) => q.v[2] - p.v[2]).forEach(({ v, a }) => letter(c, e, l, v, a)); void clamp01;
}
/** a drift of letters on the floor */
export function drift(c: C2, e: Eye, l: Lamp, x: number, z: number, r: number, n = 90, seed = 1): void { for (let i = 0; i < n; i++) { const a = hash1(i + seed) * 6.28, d = Math.sqrt(hash1(i * 3 + seed)) * r, h = 0.5 * Math.max(0, 1 - d / r) ** 1.5; const v: V = [x + Math.cos(a) * d, 0.02 + h * hash1(i * 9), z + Math.sin(a) * d * 0.7], q = hash1(i * 5) * 3, s = 0.15; face(c, e, [[v[0] - Math.cos(q) * s, v[1], v[2] - Math.sin(q) * s], [v[0] + Math.sin(q) * s, v[1] + 0.02, v[2] - Math.cos(q) * s], [v[0] + Math.cos(q) * s, v[1] + 0.03, v[2] + Math.sin(q) * s], [v[0] - Math.sin(q) * s, v[1], v[2] + Math.cos(q) * s]], under('#f0e5cb', lit(l, v, [0, 1, 0]) * (0.7 + 0.4 * hash1(i)))); } }
