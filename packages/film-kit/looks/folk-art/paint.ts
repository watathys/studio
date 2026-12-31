// The brush of a chest painter: comma strokes, dots in rows, petals in rings. Flat colour first, then white on top of it.
import { clamp01, easeOutBack, hash1 } from '../core/util';
import { at, brush, curve, ellipse, fill, polar, type C2, type P } from '../flat/pen';

export const F = { night: '#122036', deep: '#0c1626', red: '#d6352b', rust: '#9c2b22', gold: '#f3ac36', cream: '#fbeecf', leaf: '#3c8a5a', moss: '#27634b', sea: '#2a8c8c', rose: '#ee8f86', sky: '#6db3c6', skin: '#f6cfa4' } as const;
/** opens with a little spring: 0 closed, 1 open */
export const open = (t: number, a: number, time = 0.55): number => easeOutBack(clamp01((t - a) / time), 1.5);

/** a comma: round where the brush lands, a tail where it leaves */
export const comma = (c: C2, pts: readonly P[], w: number, color: string): void => brush(c, curve(pts), color, (k) => w * (1 - k) ** 0.8 * (0.75 + 0.25 * Math.min(1, k * 8)) + 1);
export function dots(c: C2, pts: readonly P[], r: number, color: string): void { for (const [x, y] of pts) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); } }
/** dots at equal steps round an oval */
export const ring = (c: C2, x: number, y: number, rx: number, ry: number, n: number, r: number, color: string, rot = 0): void => dots(c, ellipse(x, y, rx, ry, 0, n, rot, rot + Math.PI * 2), r, color);
export function petal(c: C2, x: number, y: number, a: number, l: number, w: number, color: string, o: { tip?: string; notch?: boolean } = {}): void {
  at(c, x, y, { rot: a }, () => {
    const p: P[] = o.notch ? [[0, 0], [l * 0.45, -w * 0.5], [l * 0.92, -w * 0.42], [l * 0.84, 0], [l * 0.92, w * 0.42], [l * 0.45, w * 0.5]] : [[0, 0], [l * 0.4, -w * 0.5], [l * 0.78, -w * 0.36], [l, 0], [l * 0.78, w * 0.36], [l * 0.4, w * 0.5]];
    fill(c, p, color, true); if (o.tip) { comma(c, [[l * 0.78, 0], [l * 0.5, 0], [l * 0.22, 0]], w * 0.3, o.tip); }
  });
}
export interface Bloom { k?: number; spin?: number; kind?: 'daisy' | 'rose' | 'tulip' | 'star'; colors?: readonly [string, string, string]; seed?: number }
/** a flower; r is its radius when it is open, k 0 to 1 opens it */
export function flower(c: C2, x: number, y: number, r: number, o: Bloom = {}): void {
  const { k = 1, spin = 0, kind = 'daisy', colors = [F.red, F.gold, F.cream] } = o; if (k <= 0.01) return;
  const R = r * k;
  if (kind === 'tulip') { at(c, x, y, { rot: spin, s: k }, () => { for (const s of [-1, 1]) fill(c, [[0, r * 0.6], [s * r * 0.75, r * 0.25], [s * r * 0.8, -r * 0.7], [s * r * 0.3, -r * 0.2]], colors[0], true); fill(c, [[0, r * 0.65], [-r * 0.42, 0], [0, -r * 0.85], [r * 0.42, 0]], colors[1], true); comma(c, [[0, -r * 0.5], [0, 0], [0, r * 0.4]], r * 0.16, colors[2]); for (const s of [-1, 1]) comma(c, [[s * r * 0.62, -r * 0.35], [s * r * 0.55, r * 0.05], [s * r * 0.3, r * 0.34]], r * 0.13, colors[2]); }); return; }
  const n = kind === 'rose' ? 8 : kind === 'star' ? 6 : 12;
  for (let i = 0; i < n; i++) petal(c, x, y, spin + (i / n) * 6.283, R, R * (kind === 'rose' ? 0.72 : kind === 'star' ? 0.6 : 0.42), colors[0], { tip: colors[2], notch: kind === 'rose' });
  if (kind !== 'daisy') for (let i = 0; i < n; i++) petal(c, x, y, spin + ((i + 0.5) / n) * 6.283, R * 0.66, R * 0.36, colors[1], { tip: kind === 'rose' ? colors[2] : undefined });
  fill(c, ellipse(x, y, R * 0.3, R * 0.3), colors[1]); fill(c, ellipse(x, y, R * 0.19, R * 0.19), F.rust); ring(c, x, y, R * 0.24, R * 0.24, 9, R * 0.028, colors[2], spin); dots(c, [[x, y]], R * 0.06, colors[2]); ring(c, x, y, R * 1.1, R * 1.1, n, R * 0.035, colors[2], spin + Math.PI / n);
}
/** a stem along the points with pairs of leaves; k 0 to 1 grows it, tip first. Returns where its tip is */
export function sprig(c: C2, pts: readonly P[], o: { k?: number; leaf?: number; color?: string; vein?: string; w?: number; berries?: string; pairs?: number } = {}): P {
  const { k = 1, leaf = 60, color = F.leaf, vein = F.cream, w = 12, pairs = 5 } = o, path = curve(pts), n = Math.max(2, Math.ceil(path.length * clamp01(k))), now = path.slice(0, n);
  brush(c, now, color, (u) => w * (1 - 0.6 * u));
  for (let i = 1; i <= pairs; i++) {
    const u = i / (pairs + 0.6), m = Math.floor(u * path.length), g = easeOutBack(clamp01((k - u) * 4), 1.4); if (g <= 0 || m >= n) continue;
    const a = Math.atan2(path[Math.min(path.length - 1, m + 2)][1] - path[Math.max(0, m - 2)][1], path[Math.min(path.length - 1, m + 2)][0] - path[Math.max(0, m - 2)][0]), l = leaf * (1.1 - 0.4 * u) * g;
    for (const s of [-1, 1]) { petal(c, path[m][0], path[m][1], a + s * 0.95, l, l * 0.46, color, { tip: vein }); if (o.berries) { const b = polar(path[m], a + s * 1.9, l * 0.7); dots(c, [b], l * 0.15, o.berries); dots(c, [[b[0] - l * 0.04, b[1] - l * 0.05]], l * 0.04, F.cream); } }
  }
  return now[now.length - 1];
}
export function heart(c: C2, x: number, y: number, r: number, color: string, k = 1): void { at(c, x, y, { s: k }, () => { fill(c, [[0, r * 0.95], [-r * 0.92, 0], [-r * 0.82, -r * 0.7], [-r * 0.3, -r * 0.78], [0, -r * 0.38], [r * 0.3, -r * 0.78], [r * 0.82, -r * 0.7], [r * 0.92, 0]], color, true); comma(c, [[-r * 0.5, -r * 0.48], [-r * 0.62, -r * 0.1], [-r * 0.36, r * 0.24]], r * 0.17, F.cream); }); }
export const speckle = (c: C2, n: number, y0: number, y1: number, color: string, seed = 1): void => dots(c, Array.from({ length: n }, (_, i) => [hash1(i * 3 + seed) * 1080, y0 + hash1(i * 7 + seed) * (y1 - y0)] as P), 4, color);
