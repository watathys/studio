// The knife: a dark line that swells and ends in a point, flat colour under it, and colour that is wiped away by hand (bokashi).
import { lerp } from '../core/util';
import { brush, curve, fill, inside, line, rect, swell, type C2, type P } from '../flat/pen';

export const INK = '#1d2536', INDIGO = '#27477a', BLUE = '#4f86b4', PALE = '#a9c9cf', RED = '#c2412f', OCHRE = '#d9a441', PINE = '#4d6b4a', SKIN = '#f3dcb8', SNOW = '#fbf3df', ROSE = '#e6a58f', GREY = '#8d8f8c';
/** colour that hides what lies behind it, lines too: use it for every shape that stands in front of something */
export function cover(c: C2, k: C2, pts: readonly P[], color: string | CanvasGradient, round = false): void {
  fill(c, pts, color, round); k.save(); k.globalCompositeOperation = 'destination-out'; fill(k, pts, '#000', round); k.restore();
}
/** colour with its cut line */
export function cut(c: C2, k: C2, pts: readonly P[], color: string | CanvasGradient, o: { w?: number; round?: boolean; closed?: boolean } = {}): P[] {
  const path = o.round === false ? [...pts] : curve(pts, true); cover(c, k, path, color); if (o.w !== 0) line(k, path, INK, o.w ?? 5, { closed: o.closed ?? true }); return path;
}
/** one knife line, thick in its middle */
export const knife = (k: C2, pts: readonly P[], w = 6, color = INK, round = true): void => brush(k, round ? curve(pts) : pts, color, swell(w, 0.18));
/** a colour that is wiped to nothing between y0 (full) and y1 */
export function bokashi(c: C2, y0: number, y1: number, color: string, clear: string): void {
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, color); g.addColorStop(1, clear); c.fillStyle = g; c.fillRect(-60, Math.min(y0, y1), 1200, Math.abs(y1 - y0));
}
/** long flat clouds with round ends, the way the old printers opened a picture */
export function mist(c: C2, k: C2, x: number, y: number, w: number, color = SNOW, n = 3): void {
  for (let i = 0; i < n; i++) { const h = 40, l = w * (1 - i * 0.22), ox = x + (i % 2 ? 0.2 : -0.1) * w, oy = y + i * h; c.beginPath(); c.roundRect(ox, oy, l, h, h / 2); c.fillStyle = color; c.fill(); k.beginPath(); k.roundRect(ox, oy, l, h, h / 2); k.save(); k.globalCompositeOperation = 'destination-out'; k.fill(); k.restore(); k.strokeStyle = INK; k.lineWidth = 3; k.stroke(); c.beginPath(); c.roundRect(ox + 6, oy + 3, l - 12, h - 6, h / 2); c.fill(); }
}
/** the holy mountain; (x, y) is the middle of its foot */
export function mountain(c: C2, k: C2, x: number, y: number, w: number, h: number, color = INDIGO): void {
  const side = (s: number): P[] => [[x + s * w * 0.055, y - h], [x + s * w * 0.12, y - h * 0.82], [x + s * w * 0.24, y - h * 0.5], [x + s * w * 0.5, y]], l = curve(side(-1)), r = curve(side(1)), all = [...l].reverse().concat(r);
  const g = c.createLinearGradient(0, y - h, 0, y); g.addColorStop(0, color); g.addColorStop(0.75, '#86a7b8'); g.addColorStop(1, PALE);
  cover(c, k, all, g); const snow: P[] = [[x - w * 0.055, y - h], [x - w * 0.15, y - h * 0.72], [x - w * 0.11, y - h * 0.76], [x - w * 0.1, y - h * 0.6], [x - w * 0.06, y - h * 0.74], [x - w * 0.02, y - h * 0.56], [x + w * 0.02, y - h * 0.73], [x + w * 0.07, y - h * 0.58], [x + w * 0.1, y - h * 0.76], [x + w * 0.155, y - h * 0.7], [x + w * 0.055, y - h]];
  inside(c, all, () => fill(c, snow, SNOW)); knife(k, l, 7); knife(k, r, 7); knife(k, [[x - w * 0.055, y - h], [x - w * 0.02, y - h * 0.985], [x + w * 0.02, y - h * 1.005], [x + w * 0.055, y - h]], 5); line(k, snow.slice(1, -1), INK, 2.5);
}
/** slanting rain, cut as long hairlines */
export function rain(k: C2, t: number, a = 0.8): void { k.save(); k.globalAlpha = a; for (let i = 0; i < 90; i++) { const x = ((i * 197.3) % 1300) - 60, l = 260 + (i * 61) % 240, y = (((i * 331.7 + t * 2300) % 2400) + 2400) % 2400 - 400; line(k, [[x + l * 0.16, y], [x, y + l]], INK, 2.4); } k.restore(); }
export function pine(c: C2, k: C2, x: number, y: number, s: number, flip = 1): void {
  brush(c, curve([[x, y], [x + flip * 50 * s, y - 150 * s], [x - flip * 20 * s, y - 320 * s], [x + flip * 90 * s, y - 470 * s]]), '#8a5a3f', (u) => 46 * s * lerp(1, 0.4, u)); knife(k, [[x - 22 * s, y], [x + flip * 28 * s, y - 150 * s], [x - flip * 38 * s, y - 320 * s], [x + flip * 78 * s, y - 470 * s]], 6);
  for (const [a, b, w] of [[120, 470, 230], [-60, 380, 190], [150, 300, 170], [40, 560, 180]] as const) { const cx = x + flip * a * s, cy = y - b * s; cut(c, k, [[cx - w * s, cy + 20 * s], [cx - w * 0.6 * s, cy - 34 * s], [cx, cy - 56 * s], [cx + w * 0.6 * s, cy - 34 * s], [cx + w * s, cy + 20 * s], [cx, cy + 30 * s]], PINE, { w: 4 }); for (let i = -4; i <= 4; i++) for (const d of [-0.5, 0, 0.5]) knife(k, [[cx + i * w * 0.2 * s, cy + 14 * s], [cx + (i * w * 0.2 + d * 30) * s, cy - 22 * s]], 3, INK, false); }
}
export { rect };
