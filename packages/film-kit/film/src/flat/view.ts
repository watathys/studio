// A camera over pieces that lie on a page, and the way a hand moves those pieces. For the styles that are made of cut paper.
import { hash1, lerp } from '../core/util';
import type { C2 } from './pen';

export interface View { /** what the camera looks at: the middle of the page is 540, 960 */ x: number; y: number; zoom?: number; rot?: number }
/** Draws one layer. depth 1 is the page itself; 0.6 is far behind it, 1.3 is near the lens and moves more. */
export function layer(c: C2, v: View, depth: number, draw: () => void): void {
  c.save(); c.translate(540, 960); c.rotate(v.rot ?? 0); const s = 1 + ((v.zoom ?? 1) - 1) * depth; c.scale(s, s); c.translate(-540 - (v.x - 540) * depth, -960 - (v.y - 960) * depth); draw(); c.restore();
}
/** time in the steps of a hand that moves things. Every piece moves in these; only the camera glides */
export const stepped = (t: number, perSecond = 10): number => Math.floor(t * perSecond + 1e-6) / perSecond;
/** how far piece `id` is off its place at this moment: it was touched a moment ago */
export const sway = (id: number, t: number, amount = 1): number => (hash1(id * 13.7 + Math.floor(t * 10 + 1e-6) * 5.3) - 0.5) * 2 * amount;
/** a piece thrown on the page: 0 is off it, 1 lies there; it slides a little too far and back */
export const thrown = (k: number): number => { const x = Math.min(1, Math.max(0, k)); return x >= 1 ? 1 : 1 + 2.15 * (x - 1) ** 3 + 1.15 * (x - 1) ** 2; };
/** from below the page to y */
export const up = (k: number, y: number, from = 2400): number => lerp(from, y, thrown(k));
