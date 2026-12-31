// Painted sets in greys, soft and a little crooked, always quieter than the cast. The stove has a face too.
import { lerp } from '../core/util';
import { at, curve, down, ellipse, fill, line, rect, type C2, type P } from '../flat/pen';
import { BLACK, mug, type Mug } from './cast';
import { dip, sway } from './swing';

const L = '#4a443f';
const box = (c: C2, pts: P[], color: string) => { fill(c, pts, color); line(c, pts, L, 7, { closed: true }); };
export function wall(c: C2, floor: number, t: number): void {
  c.fillStyle = down(c, 0, floor, [0, '#8d867e'], [1, '#c4beb3']); c.fillRect(-60, -60, 1200, floor + 60);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) fill(c, ellipse(i * 140 - 20, j * 170 + 60, 17, 26, 0.4), '#a59e95');
  fill(c, [[-60, floor], [1140, floor], [1140, 1980], [-60, 1980]], '#77706a');
  for (let i = -6; i < 7; i++) line(c, [[540 + i * 110, floor], [540 + i * 330, 1980]], '#5f5852', 7); for (const k of [0.1, 0.27, 0.52, 0.85]) line(c, [[-60, lerp(floor, 1960, k)], [1140, lerp(floor, 1960, k)]], '#5f5852', 7);
  void t;
}
export function windowPane(c: C2, x: number, y: number, w: number, h: number, t: number): void {
  box(c, rect(x - 18, y - 18, w + 36, h + 36), '#e3ded4'); c.fillStyle = down(c, y, y + h, [0, '#6f6963'], [1, '#d9d4ca']); c.fillRect(x, y, w, h);
  at(c, x + w * 0.5, y + h * 0.8, { rot: sway(t) * 0.04, s: 1 + dip(t) * 0.05 }, () => { fill(c, ellipse(0, 0, w * 0.26, w * 0.26), '#f7f3ea'); for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; line(c, [[Math.cos(a) * w * 0.32, Math.sin(a) * w * 0.32], [Math.cos(a) * w * 0.43, Math.sin(a) * w * 0.43]], '#f7f3ea', 9); } });
  line(c, [[x + w / 2, y], [x + w / 2, y + h]], '#e3ded4', 14); line(c, [[x, y + h / 2], [x + w, y + h / 2]], '#e3ded4', 14);
  for (const k of [0, 1]) box(c, curve([[x + (k ? w + 20 : -20), y - 30], [x + w * (k ? 0.62 : 0.38), y - 30], [x + w * (k ? 0.8 : 0.2), y + h * 0.45], [x + (k ? w + 26 : -26), y + h * 0.8]], true), '#f0ece3');
}
export function shelf(c: C2, x: number, y: number, w: number): void { box(c, rect(x, y, w, 26), '#5a534d'); for (const k of [0.12, 0.88]) box(c, [[x + w * k - 12, y + 26], [x + w * k + 12, y + 26], [x + w * k, y + 84]], '#5a534d'); }
/** the stove; it sings with its oven door. Its top is at y - h */
export function stove(c: C2, x: number, y: number, w: number, h: number, t: number, face: Mug = {}): void {
  const d = dip(t, 0.15), q = 1 + 0.03 * d;
  at(c, x, y, { sx: q, sy: 1 / q }, () => {
    for (const k of [-1, 1]) box(c, curve([[k * w * 0.4 - 24, -40], [k * w * 0.4 + 24, -40], [k * w * 0.46, 0], [k * w * 0.36, 0]], true), '#39332f');
    box(c, rect(-w / 2, -h, w, h - 30), '#6b645d'); box(c, rect(-w / 2 - 22, -h - 24, w + 44, 48), '#39332f');
    for (const k of [-0.33, -0.11, 0.11, 0.33]) at(c, k * w, -h * 0.86, { rot: sway(t, k) * 0.9 }, () => { fill(c, ellipse(0, 0, 26, 26), '#e3ded4'); line(c, [[0, 0], [0, -20]], L, 8); });
    box(c, rect(-w * 0.38, -h * 0.72, w * 0.76, h * 0.6), '#8d867e'); mug(c, 0, -h * 0.66, w * 0.17, { mouth: 'grin', talk: d, ...face });
  });
}
export function pan(c: C2, x: number, y: number, r: number): void { line(c, [[x + r * 0.8, y - 14], [x + r * 2, y - 34]], BLACK, 26); fill(c, [[x - r, y - 34], [x + r, y - 34], [x + r * 0.8, y], [x - r * 0.8, y]], BLACK); fill(c, ellipse(x, y - 34, r, r * 0.17), '#39332f'); }
export function table(c: C2, y: number): void { box(c, [[-80, y], [1160, y], [1160, y + 70], [-80, y + 70]], '#d9d4ca'); for (let i = 0; i < 12; i++) box(c, curve([[i * 110 - 90, y + 70], [i * 110 + 20, y + 70], [i * 110 - 35, y + 140]], true), i % 2 ? '#8d867e' : '#f0ece3'); fill(c, rect(-80, y + 60, 1240, 14), '#d9d4ca'); }
/** steam or music: a few round puffs that rise; k 0 to 1 */
export function puffs(c: C2, x: number, y: number, t: number, s = 1): void { for (let i = 0; i < 4; i++) { const k = (t * 0.9 + i / 4) % 1, r = (14 + 34 * k) * s; c.globalAlpha = 1 - k; fill(c, ellipse(x + Math.sin(k * 7 + i) * 26 * s, y - k * 230 * s, r, r * 0.9), '#fbf8f1'); line(c, ellipse(x + Math.sin(k * 7 + i) * 26 * s, y - k * 230 * s, r, r * 0.9), BLACK, 5, { closed: true }); } c.globalAlpha = 1; }
export function note(c: C2, x: number, y: number, s: number, rot = 0): void { at(c, x, y, { s, rot }, () => { for (const [w, col] of [[22, BLACK], [9, '#fbf8f1']] as const) { line(c, [[0, 0], [0, -74], [46, -60]], col, w); c.beginPath(); c.ellipse(-14, 4, 20, 15, -0.3, 0, 7); c.lineWidth = w; c.strokeStyle = col; c.stroke(); c.fillStyle = col; c.fill(); } }); }
