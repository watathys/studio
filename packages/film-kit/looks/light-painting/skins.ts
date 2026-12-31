// Forms to weave threads over. Each is a skin: (u round it, v along it) to a point, both 0 to 1.
import { clamp01, lerp } from '../core/util';
import { smooth, type Skin, type V3 } from './weave';

export const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mid = (a: V3, b: V3, k = 0.5): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const size = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => { const l = size(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** a value along a form, from [place 0 to 1, value] pairs, without corners */
export const along = (keys: readonly (readonly [number, number])[]) => (v: number): number => { const i = Math.max(0, Math.min(keys.length - 2, keys.findIndex((k) => k[0] > v) - 1)), at = v >= keys[keys.length - 1][0] ? keys.length - 2 : i, [a, b] = [keys[at], keys[at + 1]], k = clamp01((v - a[0]) / (b[0] - a[0])); return lerp(a[1], b[1], k * k * (3 - 2 * k)); };

export interface Frame { p: V3; t: V3; side: V3; up: V3 }
/** The line a body is built on. `side`: which way its side points (a fish that swims in x and y has side [0, 0, 1]); without it, it is found. */
export function spine(points: readonly V3[], o: { side?: V3; n?: number } = {}): (v: number) => Frame {
  const n = o.n ?? 18, line = smooth(points, 10), len = line.slice(1).reduce((s, p, i) => [...s, s[i] + size(minus(p, line[i]))], [0]), all = len[len.length - 1] || 1; let j = 0;
  const pts = Array.from({ length: n + 1 }, (_, i) => { const d = (i / n) * all; while (j < len.length - 2 && len[j + 1] < d) j++; return mid(line[j], line[j + 1] ?? line[j], clamp01((d - len[j]) / ((len[j + 1] ?? all) - len[j] || 1))); });
  let last: V3 | undefined; const f = pts.map((p, i): Frame => { const t = unit(minus(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])), want = o.side ?? last ?? (Math.abs(t[2]) < 0.8 ? [0, 0, 1] : [1, 0, 0]) as V3, side = unit(plus(want, t, -dot(want, t))); last = side; return { p, t, side, up: cross(side, t) }; });
  return (v) => { const x = clamp01(v) * n, i = Math.min(n - 1, Math.floor(x)), k = x - i, a = f[i], b = f[i + 1]; return { p: mid(a.p, b.p, k), t: mid(a.t, b.t, k), side: mid(a.side, b.side, k), up: mid(a.up, b.up, k) }; };
}
/** round a line of points: an arm, a trunk, a fish. `r` is its radius along it; `flat` makes it wider sideways than high (1 is round) */
export function tube(points: readonly V3[], r: number | ((v: number) => number), o: { flat?: number; side?: V3; n?: number } = {}): Skin {
  const at = spine(points, o), rad = typeof r === 'number' ? () => r : r, flat = o.flat ?? 1;
  return (u, v) => { const f = at(v), a = u * 6.2832, q = rad(v); return plus(plus(f.p, f.side, Math.cos(a) * q * flat), f.up, Math.sin(a) * q); };
}
/** turned on a wheel: `profile` is a list of [radius, height], from the top down or the bottom up. `deep` makes it flatter from front to back */
export function turned(profile: readonly (readonly [number, number])[], deep = 1): Skin {
  const line = smooth(profile.map(([r, y]) => [r, y, 0] as V3), 8), at = (v: number): V3 => { const x = clamp01(v) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(x)); return mid(line[i], line[i + 1], x - i); };
  return (u, v) => { const [r, y] = at(v), a = u * 6.2832; return [Math.cos(a) * Math.max(0, r), y, Math.sin(a) * Math.max(0, r) * deep]; };
}
export const ball = (rx: number, ry = rx, rz = rx, c: V3 = [0, 0, 0]): Skin => (u, v) => { const a = u * 6.2832, b = v * 3.1416; return [c[0] + Math.sin(b) * Math.cos(a) * rx, c[1] + Math.cos(b) * ry, c[2] + Math.sin(b) * Math.sin(a) * rz]; };
/** the four walls of a box, its foot at y 0: u goes round the walls, v goes up */
export const walls = (w: number, h: number, d: number): Skin => (u, v) => { const all = 2 * (w + d), x = (((u % 1) + 1) % 1) * all, y = v * h; if (x < w) return [-w / 2 + x, y, d / 2]; if (x < w + d) return [w / 2, y, d / 2 - (x - w)]; if (x < 2 * w + d) return [w / 2 - (x - w - d), y, -d / 2]; return [-w / 2, y, -d / 2 + (x - 2 * w - d)]; };
/** a cloth, a leaf, a page, a wing: between four corners (a to b is v 0, d to c is v 1), `bulge` lifts its middle */
export const cloth = (a: V3, b: V3, c: V3, d: V3, bulge: V3 = [0, 0, 0]): Skin => (u, v) => plus(mid(mid(a, b, u), mid(d, c, u), v), bulge, Math.sin(u * Math.PI) * Math.sin(v * Math.PI));
/** the same skin, somewhere else, turned round the upright axis and larger */
export const moved = (skin: Skin, at: V3, turn = 0, k = 1): Skin => (u, v) => { const p = skin(u, v), c = Math.cos(turn), s = Math.sin(turn); return [at[0] + (p[0] * c + p[2] * s) * k, at[1] + p[1] * k, at[2] + (p[2] * c - p[0] * s) * k]; };

// ---- lines to draw with `lines`
export const ring = (r: number, c: V3 = [0, 0, 0], flat: 'xy' | 'xz' = 'xy', n = 48): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 6.2832; return flat === 'xy' ? [c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r, c[2]] : [c[0] + Math.sin(a) * r, c[1], c[2] + Math.cos(a) * r]; });
export const heart = (r: number, c: V3 = [0, 0, 0]): V3[] => Array.from({ length: 61 }, (_, i) => { const a = (i / 60) * 6.2832; return [c[0] + (r / 16) * 16 * Math.sin(a) ** 3, c[1] + (r / 16) * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), c[2]]; });
export const star = (r: number, c: V3 = [0, 0, 0], points = 5): V3[] => Array.from({ length: points * 2 + 1 }, (_, i) => { const a = (i / points) * Math.PI, q = i % 2 ? r * 0.42 : r; return [c[0] + Math.sin(a) * q, c[1] + Math.cos(a) * q, c[2]]; });
export const boxEdges = (w: number, h: number, d: number, c: V3 = [0, 0, 0]): V3[][] => { const [x, z] = [w / 2, d / 2], p = (a: number, y: number, b: number): V3 => [c[0] + a, c[1] + y, c[2] + b], loop = (y: number) => [p(-x, y, z), p(x, y, z), p(x, y, -z), p(-x, y, -z), p(-x, y, z)]; return [loop(0), loop(h), ...([[-x, z], [x, z], [x, -z], [-x, -z]] as const).map(([a, b]) => [p(a, 0, b), p(a, h, b)])]; };
