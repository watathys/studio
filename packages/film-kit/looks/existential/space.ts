// Real depth for drawn rooms: a camera that turns places in metres into places on the page, and a lamp that says how bright
// a place is. x right, y up, z away from us.
import { clamp01 } from '../core/util';
import { alpha, fill, type C2, type P } from '../flat/pen';

export type V = readonly [number, number, number];
export interface Eye { at: V; /** where it looks, up or down and to the side, radians */ tilt?: number; pan?: number; /** px a metre is at 1 m */ zoom?: number }
const NEAR = 0.25;
export interface Seen { p: P; z: number; s: number }
/** a place in metres on the page; s is px a metre there. z under 0.25 is behind the camera */
export function see(e: Eye, v: V): Seen {
  const [x, y, z0] = [v[0] - e.at[0], v[1] - e.at[1], v[2] - e.at[2]], pan = e.pan ?? 0, tilt = e.tilt ?? 0;
  const x1 = x * Math.cos(pan) - z0 * Math.sin(pan), z1 = x * Math.sin(pan) + z0 * Math.cos(pan), y2 = y * Math.cos(tilt) - z1 * Math.sin(tilt), z2 = Math.max(NEAR, y * Math.sin(tilt) + z1 * Math.cos(tilt)), s = (e.zoom ?? 1150) / z2;
  return { p: [540 + x1 * s, 880 - y2 * s], z: z2, s };
}
export interface Lamp { at: V; /** metres it reaches */ reach: number; power?: number; color?: string }
/** 0 to 1: the light that falls on a place whose face looks along n */
export function lit(l: Lamp, v: V, n: V): number {
  const d: V = [l.at[0] - v[0], l.at[1] - v[1], l.at[2] - v[2]], r = Math.hypot(...d) || 1, face = Math.max(0.12, (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) / r);
  return clamp01(((l.power ?? 1) * face) / (1 + (r / l.reach) ** 2 * 4));
}
const bytes = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const NIGHT = [13, 19, 34] as const;
/** a surface colour under that much light: warm where the lamp is, blue-black where it is not */
export function under(color: string, k: number, warm = '#ffc27a'): string {
  const c = bytes(color), w = bytes(warm); return `rgb(${c.map((v, i) => Math.round(Math.min(255, (v / 255) * (NIGHT[i] * 1.5 + w[i] * k * 1.25)))).join(',')})`;
}
/** four corners in metres, filled; grows half a pixel so neighbours have no gap */
export function face(c: C2, e: Eye, q: readonly V[], color: string): void {
  const s = q.map((v) => see(e, v)); if (s.every((v) => v.z <= NEAR)) return;
  fill(c, s.map((v) => v.p), color); c.strokeStyle = color; c.lineWidth = 1.2; c.stroke();
}
/** light in the air under a hanging lamp: a cone from the lamp to the floor */
export function cone(c: C2, e: Eye, l: Lamp, floor: number, r: number, a = 0.5): void {
  const top = see(e, l.at), foot = see(e, [l.at[0], floor, l.at[2]]), w = r * foot.s, g = c.createLinearGradient(0, top.p[1], 0, foot.p[1]), col = l.color ?? '#ffc27a';
  g.addColorStop(0, alpha(col, a)); g.addColorStop(0.5, alpha(col, a * 0.42)); g.addColorStop(1, alpha(col, a * 0.1));
  fill(c, [[top.p[0] - top.s * 0.12, top.p[1]], [top.p[0] + top.s * 0.12, top.p[1]], [foot.p[0] + w, foot.p[1]], [foot.p[0], foot.p[1] + w * 0.16], [foot.p[0] - w, foot.p[1]]], g);
}
/** the lamp itself: what the eye goes to first */
export function bulb(c: C2, e: Eye, l: Lamp, size = 0.1): void { const v = see(e, l.at), r = Math.max(3, size * v.s), col = l.color ?? '#ffc27a'; for (const [k, a] of [[5, 0.14], [2.4, 0.35], [1, 1]] as const) { c.beginPath(); c.arc(v.p[0], v.p[1], r * k, 0, 7); c.fillStyle = alpha(k === 1 ? '#fff3d6' : col, a); c.fill(); } }
