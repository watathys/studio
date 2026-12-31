// Scissors and flat paint. A thing is three or four plain shapes; nothing is round that can be a wedge.
import { easeOutBack, remap } from '../core/util';
import { at, ellipse, fill, line, polar, rect, type C2, type P } from '../flat/pen';

export const C = { cream: '#f6ecd5', ink: '#23212a', tomato: '#de4a2e', mustard: '#efb038', teal: '#1f6b70', sky: '#8fc3bd', olive: '#7b8440', pink: '#f0a79a', brown: '#7a4a2f', blue: '#2f4f86' } as const;

/** a snap: nothing, then all of it, a little past, and still. Everything in this style moves with it. */
export const snap = (t: number, a: number, time = 0.22): number => easeOutBack(remap(t, a, a + time), 2.1);

/** the whole page in one colour, and maybe a second one below y */
export function ground(c: C2, color: string, low?: string, y = 1300, slant = 0): void {
  fill(c, rect(-20, -20, 1120, 1960), color);
  if (low) fill(c, [[-20, y + slant], [1100, y - slant], [1100, 1960], [-20, 1960]], low);
}
export const disc = (c: C2, x: number, y: number, r: number, color: string): void => fill(c, ellipse(x, y, r, r, 0, 60), color);
/** a star of long thin rays, the period's favourite */
export function burst(c: C2, x: number, y: number, r: number, color: string, o: { n?: number; rot?: number; k?: number; w?: number } = {}): void {
  const { n = 8, rot = 0, k = 1, w = 0.09 } = o;
  for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2, l = r * k * (i % 2 ? 0.62 : 1); fill(c, [polar([x, y], a - Math.PI / 2, r * w), polar([x, y], a, l), polar([x, y], a + Math.PI / 2, r * w)], color); }
}
/** a clock: the hands say h (0 to 12); the face may be any colour */
export function clockFace(c: C2, k: C2, x: number, y: number, r: number, h: number, o: { face?: string; mark?: string } = {}): void {
  disc(c, x, y, r, o.face ?? C.cream);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; line(k, [polar([x, y], a, r * (i % 3 ? 0.84 : 0.74)), polar([x, y], a, r * 0.92)], o.mark ?? C.ink, r * (i % 3 ? 0.02 : 0.05), { cap: 'butt' }); }
  const hand = (a: number, l: number, w: number) => fill(c, [polar([x, y], a - Math.PI / 2, r * w), polar([x, y], a, r * l), polar([x, y], a + Math.PI / 2, r * w), polar([x, y], a + Math.PI, r * 0.12)], o.mark ?? C.ink);
  hand((h / 12) * Math.PI * 2 - Math.PI / 2, 0.5, 0.06); hand(h * Math.PI * 2 - Math.PI / 2, 0.78, 0.04); disc(c, x, y, r * 0.06, o.mark ?? C.ink);
}
/** a town of slabs with window dots along y */
export function town(c: C2, k: C2, y: number, colors: readonly string[], o: { x?: number; h?: number; n?: number; s?: number } = {}): void {
  const { x = 0, h = 420, n = 9 } = o, w = 1500 / n;
  for (let i = 0; i < n; i++) {
    const H = h * (0.45 + 0.55 * Math.abs(Math.sin(i * 2.7 + 1))), l = x + i * w, col = colors[i % colors.length];
    fill(c, i % 3 === 1 ? [[l, y], [l, y - H * 0.8], [l + w * 0.5, y - H], [l + w * 0.96, y - H * 0.8], [l + w * 0.96, y]] : rect(l, y - H, w * 0.96, H), col);
    for (let r = 0; r < Math.floor(H / 92); r++) for (let q = 0; q < 3; q++) if ((r * 5 + q * 3 + i) % 4) fill(k, rect(l + w * (0.17 + q * 0.25), y - H * 0.78 + r * 84, w * 0.12, 34), C.ink);
  }
}
/** a tree: a leaf on a stick */
export function leafTree(c: C2, k: C2, x: number, y: number, h: number, color: string, lean = 0): void {
  const top: P = [x + lean * h, y - h];
  fill(c, [[x, y - h * 0.2], [x - h * 0.2 + lean * h * 0.5, y - h * 0.55], top, [x + h * 0.2 + lean * h * 0.5, y - h * 0.55]], color, false);
  line(k, [[x, y], [x + lean * h * 0.85, y - h * 0.85]], C.ink, 6, { cap: 'butt' });
  for (const s of [-1, 1]) for (const u of [0.35, 0.5, 0.65]) line(k, [[x + lean * h * u, y - h * u], [x + lean * h * u + s * h * 0.09, y - h * (u + 0.09)]], C.ink, 4, { cap: 'butt' });
}
/** a box that talks: a meeting, a phone, a boss. open 0 to 1 */
export function talker(c: C2, k: C2, x: number, y: number, w: number, color: string, open: number, o: { s?: number; dark?: string; tail?: number } = {}): void {
  at(c, x, y, { s: o.s ?? 1 }, () => { fill(c, rect(-w / 2, -w * 0.36, w, w * 0.72), color); fill(c, [[(o.tail ?? 0.1) * w, w * 0.34], [(o.tail ?? 0.1) * w + w * 0.18, w * 0.34], [(o.tail ?? 0.1) * w + w * 0.02, w * 0.56]], color); });
  at(k, x, y, { s: o.s ?? 1 }, () => {
    const m = w * (0.03 + 0.15 * open), ink = o.dark ?? C.ink;
    fill(k, [[-w * 0.26, 0], [-w * 0.09, -m], [0, -m * 0.55], [w * 0.09, -m], [w * 0.26, 0], [0, m * 1.3]], ink);
  });
}
