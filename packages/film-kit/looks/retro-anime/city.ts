// Painted scenery: a city under a huge sun, towers of cloud, the line above the roofs, the last train.
import { clamp01, hash1, lerp, noise1 } from '../core/util';
import { alpha, curve, down, ellipse, fill, glowAt, inside, line, rect, type C2, type P } from '../flat/pen';
import { cel, front, INK, nowhere, TONES } from './cel';

export type Hour = 'sunset' | 'dusk' | 'night' | 'day';
export const SKY = { sunset: ['#3b2a78', '#a03a86', '#f2616a', '#ffab5a', '#ffe08a'], dusk: ['#141445', '#3a2a7a', '#8a3f94', '#e8657e', '#ffb070'], night: ['#070a24', '#101a48', '#1f2c6e', '#36448c', '#5a5fa8'], day: ['#2f7fd0', '#5aa8e4', '#8fcdf0', '#c8ecf6', '#f4fbf0'] } as const;
export const sky = (c: C2, hour: Hour, horizon = 1300): void => { const s = SKY[hour]; fill(c, rect(-20, -20, 1120, 1960), down(c, 0, horizon, [0, s[0]], [0.34, s[1]], [0.64, s[2]], [0.86, s[3]], [1, s[4]])); };
export function sun(c: C2, glow: C2, x: number, y: number, r: number, t: number): void { fill(c, ellipse(x, y, r, r, 0, 60), down(c, y - r, y + r, [0, '#fff3b0'], [0.6, '#ffb44a'], [1, '#ff5a4e'])); fill(glow, ellipse(x, y, r, r, 0, 60), down(glow, y - r, y + r, [0, '#6e5426'], [1, '#4a1a18'])); for (let i = 0; i < 5; i++) { const v = y + r * (0.18 + i * 0.17) + Math.sin(t * 0.7 + i) * 3, w = Math.sqrt(Math.max(0, r * r - (v - y) ** 2)); fill(c, rect(x - w - 4, v, w * 2 + 8, 5 + i * 3.4), '#f2616a'); fill(glow, rect(x - w - 4, v, w * 2 + 8, 5 + i * 3.4), '#3a1420'); } }
/** a tower of cloud, lit from the sun's side (lit -1 left, 1 right) */
export function cloud(c: C2, x: number, y: number, w: number, o: { seed?: number; lit?: number; tones?: readonly [string, string, string] } = {}): void {
  const { seed = 1, lit = 1, tones = ['#7a4a94', '#e88a92', '#ffe2b0'] } = o, balls = Array.from({ length: 16 }, (_, i) => { const k = (i / 15) * 2 - 1, r = w * (0.09 + 0.12 * (1 - Math.abs(k)) * (0.6 + 0.7 * hash1(i + seed))); return [x + k * w * 0.5, y - (1 - k * k) * w * 0.26 * (0.5 + hash1(i * 3 + seed)), r] as const; });
  tones.forEach((tone, n) => balls.forEach(([bx, by, r]) => { fill(c, ellipse(bx + lit * r * 0.24 * n, by - r * 0.2 * n, r * (1 - n * 0.24), r * (1 - n * 0.26), 0, 22), tone); })); fill(c, [[x - w * 0.62, y + w * 0.05], [x + w * 0.62, y + w * 0.05], [x + w * 0.4, y - w * 0.06], [x - w * 0.4, y - w * 0.06]], tones[0], true);
}
/** thin bands of cloud low over the city */
export const bands = (c: C2, y: number, n: number, color: string, seed = 1, dx = 0): void => { for (let i = 0; i < n; i++) { const w = 260 + hash1(i + seed) * 520, x = ((hash1(i * 5 + seed) * 1500 + dx * (0.5 + hash1(i))) % 1700) - 300, v = y + i * 34 - n * 17; fill(c, [[x, v], [x + w * 0.4, v - 9 - 8 * hash1(i)], [x + w, v], [x + w * 0.5, v + 9]], color, true); } };
/** a row of buildings; dx pans it (it goes on for ever). lights 0 to 1 is how many windows burn */
export function skyline(c: C2, glow: C2, base: number, o: { high?: number; w?: number; color?: string; edge?: string; seed?: number; dx?: number; lights?: number; lamp?: string } = {}): void {
  const { high = 420, w = 110, color = '#3a2358', edge = '#ff9a6a', seed = 1, dx = 0, lights = 0.4, lamp = '#ffd98a' } = o, first = Math.floor(dx / w) - 1;
  for (let i = first; i < first + Math.ceil(1080 / w) + 3; i++) {
    const r = (n: number) => hash1(i * 7.1 + n + seed * 13), x = i * w - dx, bw = w * (0.8 + 0.5 * r(1)), h = high * (0.35 + 0.65 * r(2) ** 1.4), y = base - h; fill(c, rect(x, y, bw, h + 700), color); fill(c, rect(x + bw - w * 0.05, y, w * 0.05, h + 700), edge);
    if (r(3) > 0.6) { fill(c, rect(x + bw * 0.3, y - h * 0.08, bw * 0.36, h * 0.08), color); line(c, [[x + bw * 0.48, y - h * 0.08], [x + bw * 0.48, y - h * 0.08 - 46]], color, 4); } if (r(4) > 0.78) { const s = bw * 0.7; fill(c, rect(x + bw * 0.1, y - s * 0.5, s, s * 0.4), ['#e0257a', '#2fb0c0', '#ffb02e'][Math.floor(r(5) * 3)]); if (lights) fill(glow, rect(x + bw * 0.1, y - s * 0.5, s, s * 0.4), alpha(['#e0257a', '#2fb0c0', '#ffb02e'][Math.floor(r(5) * 3)], 0.5 * lights)); }
    const cw = w * 0.13, ch = w * 0.17; for (let a = 0; a < Math.floor((bw - w * 0.1) / (cw * 1.6)); a++) for (let b = 0; b < Math.floor(h / (ch * 1.7)); b++) { if (hash1(i * 31 + a * 7 + b * 3 + seed) > lights) continue; const q = rect(x + w * 0.09 + a * cw * 1.6, y + w * 0.12 + b * ch * 1.7, cw, ch); fill(c, q, lamp); fill(glow, q, alpha(lamp, 0.34)); }
  }
}
/** the line on its pillars. y is the top of the deck */
export const viaduct = (plate: C2, glow: C2, y: number, o: { dx?: number; tall?: number; every?: number } = {}): void => front(plate, glow, (c) => deck(c, y, o));
function deck(c: C2, y: number, o: { dx?: number; tall?: number; every?: number } = {}): void {
  const { dx = 0, tall = 700, every = 620 } = o; fill(c, rect(-20, y, 1120, 96), '#5a3560'); fill(c, rect(-20, y, 1120, 16), '#ffb07a'); fill(c, rect(-20, y + 74, 1120, 22), '#38204c'); for (let x = -((dx % 90) + 90) % 90; x < 1100; x += 90) fill(c, rect(x, y + 20, 5, 50), '#472a56');
  for (let x = (-(dx % every) - every) % every - 60; x < 1200; x += every) { fill(c, [[x, y + 96], [x + 200, y + 96], [x + 150, y + 170], [x + 150, y + tall], [x + 50, y + tall], [x + 50, y + 170]], '#4a2b5a'); fill(c, rect(x + 132, y + 150, 18, tall), '#f08a6a'); }
}
/** masts and wires; they give the pan its speed */
export function wires(c: C2, y: number, o: { dx?: number; every?: number; high?: number; color?: string } = {}): void { const { dx = 0, every = 760, high = 420, color = '#24123a' } = o; for (let x = (-(dx % every) - every) % every; x < 1100 + every; x += every) { fill(c, rect(x, y - high, 17, high), color); fill(c, rect(x - 60, y - high + 34, 130, 10), color); for (const d of [0, 22, 60]) line(c, Array.from({ length: 13 }, (_, i) => [x + (i / 12) * every, y - high + 34 + d + Math.sin((i / 12) * Math.PI) * 44] as P), color, 3.4); } }
/** the train, seen from the side; x is its nose (it runs to the right), y the rail. h is how high */
export interface Train { cars?: number; stripe?: string; lamp?: number }
export function train(plate: C2, glow: C2, x: number, y: number, h: number, o: Train = {}): void { front(plate, glow, (c) => cars(c, null, x, y, h, o)); cars(null, glow, x, y, h, o); }
function cars(plate: C2 | null, light: C2 | null, x: number, y: number, h: number, o: Train): void {
  // the paint and the light are the same drawing on two plates: what is not wanted goes to a plate nobody sees
  const c = plate ?? nowhere(), glow = light ?? nowhere();
  const { cars = 4, stripe = '#ff6a2e', lamp = 1 } = o, w = h * 3.7, body = down(c, y - h, y, [0, '#fff2dc'], [0.55, '#e8c4c0'], [1, '#8f6a94']);
  for (let i = cars - 1; i >= 0; i--) {
    const r = x - i * (w + h * 0.07), l = r - w, nose = i === 0 ? h * 0.24 : 0; if (r < -60 || l > 1140) continue;
    line(c, [[l, y - h * 0.1], [r - nose, y - h * 0.1]], '#24123a', h * 0.2, { cap: 'butt' }); for (const q of [0.12, 0.24, 0.72, 0.84]) { fill(c, ellipse(l + w * q, y - h * 0.08, h * 0.1, h * 0.1), '#24123a'); fill(c, ellipse(l + w * q, y - h * 0.08, h * 0.045, h * 0.045), '#c98a7a'); }
    const b: P[] = [[l, y - h], [r - nose * 1.4, y - h], [r - nose * 0.4, y - h * 0.86], [r, y - h * 0.4], [r, y - h * 0.16], [l, y - h * 0.16]]; line(c, b, INK, h * 0.026, { closed: true }); fill(c, b, body); inside(c, b, () => { fill(c, rect(l, y - h * 0.4, w + 9, h * 0.09), stripe); fill(c, rect(l, y - h * 0.28, w + 9, h * 0.03), stripe); fill(c, rect(l, y - h, w + 9, h * 0.07), '#b088a4'); });
    for (let n = 0; n < 6; n++) { const a = l + w * (0.05 + n * 0.152), door = n % 2 === 1, q = door ? rect(a, y - h * 0.86, w * 0.1, h * 0.68) : rect(a, y - h * 0.82, w * 0.115, h * 0.33); line(c, q, INK, h * 0.018, { closed: true }); if (door) fill(c, q, '#d9b4b4'); const win = door ? rect(a + w * 0.018, y - h * 0.79, w * 0.064, h * 0.3) : q; fill(c, win, '#ffe9a0'); fill(glow, win, alpha('#ffce6a', 0.5 * lamp)); if (hash1(i * 9 + n) > 0.4) { const m = a + w * 0.055; fill(c, ellipse(m, y - h * 0.65, h * 0.05, h * 0.06), '#7a3a5e'); fill(c, [[m - h * 0.09, y - h * 0.49], [m - h * 0.07, y - h * 0.58], [m + h * 0.07, y - h * 0.58], [m + h * 0.09, y - h * 0.49]], '#7a3a5e'); } }
    if (!i) { fill(c, [[r - nose * 1.25, y - h * 0.84], [r - nose * 0.52, y - h * 0.82], [r - nose * 0.16, y - h * 0.5], [r - nose * 1.25, y - h * 0.5]], '#3a2f6e'); fill(c, [[r - nose * 1.1, y - h * 0.82], [r - nose * 0.8, y - h * 0.82], [r - nose * 1.1, y - h * 0.56]], '#a9c4ff'); fill(c, ellipse(r - h * 0.05, y - h * 0.3, h * 0.05, h * 0.055), '#fffbe0'); fill(glow, ellipse(r - h * 0.05, y - h * 0.3, h * 0.09, h * 0.09), '#fff0b8'); const g = glow.createLinearGradient(r, 0, r + h * 3, 0); g.addColorStop(0, 'rgba(255,226,150,0.5)'); g.addColorStop(1, 'rgba(255,226,150,0)'); fill(glow, [[r, y - h * 0.33], [r + h * 3, y - h * 0.75], [r + h * 3, y + h * 0.05], [r, y - h * 0.27]], g); }
  }
}
export function road(c: C2, y: number, dx = 0): void { fill(c, rect(-20, y, 1120, 1960 - y), down(c, y, 1920, [0, '#8a4a78'], [0.3, '#5a3068'], [1, '#2a1644'])); fill(c, rect(-20, y, 1120, 12), '#ffb07a'); for (let i = 0; i < 26; i++) { const v = y + 24 + hash1(i) * (1900 - y), w = 60 + 260 * hash1(i * 3), sp = 1 + (v - y) / 500, x = (((hash1(i * 7) * 1500 - dx * sp) % 1500) + 1500) % 1500 - 240; fill(c, rect(x, v, w, 3 + (v - y) * 0.012), i % 3 ? '#a3587e' : '#3c2052'); } }
export const fence = (plate: C2, glow: C2, y: number, dx = 0): void => front(plate, glow, (c) => rail(c, y, dx));
function rail(c: C2, y: number, dx: number): void { for (const v of [0, 58]) { line(c, [[-20, y - 120 + v], [1100, y - 120 + v]], INK, 20, { cap: 'butt' }); line(c, [[-20, y - 120 + v], [1100, y - 120 + v]], '#e8d8d4', 12, { cap: 'butt' }); } for (let x = ((-dx % 330) - 330) % 330; x < 1100; x += 330) cel(c, rect(x, y - 150, 24, 160), TONES.white, { round: false, w: 4, shade: [rect(x, y - 150, 9, 170)] }); }
/** petals, sparks or dust that the wind carries across */
export function drift(c: C2, t: number, o: { n?: number; color?: string; size?: number; vx?: number; vy?: number; seed?: number } = {}): void { const { n = 26, color = '#ffc4c4', size = 13, vx = -520, vy = 120, seed = 1 } = o; for (let i = 0; i < n; i++) { const k = 0.6 + 0.8 * hash1(i * 3 + seed), x = (((hash1(i + seed) * 1300 + t * vx * k) % 1300) + 1300) % 1300 - 110, y = (((hash1(i * 5 + seed) * 2000 + t * vy * k + 40 * noise1(t + i, 2)) % 2000) + 2000) % 2000 - 40, a = t * 4 * k + i; fill(c, ellipse(x, y, size * k, size * k * (0.25 + 0.6 * Math.abs(Math.sin(a))), a, 10), color); } }
export { curve, clamp01, glowAt, lerp };
