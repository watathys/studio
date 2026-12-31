// Things on the desk: photographs, clocks, a train, newspapers, labels, charts and maps.
import { clamp01, hash1 } from '../core/util';
import { picture, pictures } from '../core/pictures';
import { lay, piece, printed, type Piece } from '../flat/cut';
import { at, curve, ellipse, fill, inside, line, polar, rect, type C2, type P } from '../flat/pen';
import { marker, pencil } from './marks';
import { thrown } from '../flat/view';
import { INK, scrap, type Paper } from './paper';
import bird from './pictures/bird.webp';
import camera from './pictures/camera.webp';
import cloud from './pictures/cloud.webp';
import cypress from './pictures/cypress.webp';
import editor from './pictures/editor.webp';
import hall from './pictures/hall.webp';
import handUrl from './pictures/hand.webp';
import houses from './pictures/houses.webp';
import laptop from './pictures/laptop.webp';
import news from './pictures/news.webp';
import oak from './pictures/oak.webp';
import plane from './pictures/plane.webp';
import reel from './pictures/reel.webp';
import tower from './pictures/tower.webp';
import tv from './pictures/tv.webp';
import typewriter from './pictures/typewriter.webp';
/** The box of old photographs, cut out already. `hand` holds scissors, `editor` is a man at a film machine. */
pictures({ bird, camera, cloud, cypress, editor, hall, hand: handUrl, houses, laptop, news, oak, plane, reel, tower, tv, typewriter });

const cuts = new Map<string, Piece>();
/** A photograph, h high, its foot in the middle at (x, y). `print`: 'colour' as it is, 'dots' or 'grey' black and white. `edge`: px of white edge for a picture of your own that has none. */
export function photo(c: C2, name: string, x: number, y: number, h: number, o: { print?: 'colour' | 'dots' | 'grey'; rot?: number; flip?: boolean; edge?: number; a?: number } = {}): void {
  const { print = 'colour', edge = 0 } = o, img = picture(name), key = `${name}:${print}:${edge}:${Math.round(h / 60)}`;
  let p = cuts.get(key);
  if (!p) {
    const w = (h * img.width) / img.height, draw = (g: C2) => { g.imageSmoothingQuality = 'high'; g.drawImage(img, -w / 2, -h, w, h); };
    if (edge) p = piece(`photo:${key}`, [-w / 2, -h, w / 2, 0], draw, { print: print === 'colour' ? 'plain' : print, edge });
    else { const res = Math.min(1.5, (img.height / h) * 1.2), can = document.createElement('canvas'); can.width = Math.ceil(w * res); can.height = Math.ceil(h * res); const g = can.getContext('2d', { willReadFrequently: print !== 'colour' })!; g.setTransform(res, 0, 0, res, (w / 2) * res, h * res); draw(g); g.setTransform(1, 0, 0, 1, 0, 0); if (print !== 'colour') printed(g, can.width, can.height, print === 'dots' ? 7.4 * res : 0, [238, 230, 212], [24, 22, 26], 235); p = { can, x: -w / 2, y: -h, w, h }; }
    cuts.set(key, p);
  }
  const s = h / (p.h - (edge ? p.h - h : 0)); lay(c, p, x, y, { rot: o.rot, s, sx: o.flip ? -1 : 1, a: o.a });
}

const grey = (v: number): string => { const n = Math.round(255 * clamp01(v)); return `rgb(${n},${n},${n})`; };
/** A round clock, its middle at (x, y), r px. `time` in minutes after twelve (708 is 11:48). */
export function clock(c: C2, key: string, x: number, y: number, r: number, time: number, o: { rot?: number; s?: number; hand?: string } = {}): void {
  const p = piece(`clock:${key}`, [-r, -r, r, r], (g) => {
    fill(g, ellipse(0, 0, r, r, 0, 60), grey(0.16)); fill(g, ellipse(-r * 0.03, -r * 0.03, r * 0.95, r * 0.95, 0, 60), grey(0.62)); fill(g, ellipse(0, 0, r * 0.87, r * 0.87, 0, 60), grey(0.1)); fill(g, ellipse(0, 0, r * 0.84, r * 0.84, 0, 60), grey(0.97));
    for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.2832, q = i % 5 ? 0.77 : 0.73; line(g, [polar([0, 0], a, r * 0.81), polar([0, 0], a, r * q)], grey(0.1), r * (i % 5 ? 0.012 : 0.03)); }
    g.fillStyle = grey(0.06); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${r * 0.2}px CapSans`; for (let i = 1; i <= 12; i++) { const q = polar([0, 0], (i / 12) * 6.2832 - Math.PI / 2, r * 0.6); g.fillText(String(i), q[0], q[1] + r * 0.012); }
  }, { print: 'grey', live: String(r) });
  lay(c, p, x, y, { rot: o.rot, s: o.s });
  at(c, x, y, { rot: o.rot, s: o.s }, () => { const m = (time / 60) * 6.2832 - Math.PI / 2, h = (time / 720) * 6.2832 - Math.PI / 2; for (const [a, l, w, col] of [[h, 0.44, 0.075, INK.black], [m, 0.7, 0.05, o.hand ?? INK.red]] as const) { c.save(); c.shadowColor = 'rgba(12,8,6,0.45)'; c.shadowBlur = 5; c.shadowOffsetY = 4; const b = a + Math.PI / 2, e = polar([0, 0], a, r * l), s = polar([0, 0], a, -r * 0.14); fill(c, [polar(s, b, r * w * 0.6), polar(e, b, r * w * 0.3), polar(e, a, r * 0.05), polar(e, b, -r * w * 0.3), polar(s, b, -r * w * 0.6)], col); c.restore(); } fill(c, ellipse(0, 0, r * 0.06, r * 0.06), INK.black); });
}
/** A steam train that goes right; w px long, its wheels on y, the front at x. `run` px it has travelled turns the wheels. */
export function train(c: C2, x: number, y: number, w: number, run: number): void {
  const k = w / 1000, turn = run / (62 * k);
  const p = piece('train', [-1000 * k, -430 * k, 20 * k, 6 * k], (g) => at(g, 0, 0, { s: k }, () => {
    const metal = (x0: number, y0: number, w0: number, h0: number, v: number) => { const gr = g.createLinearGradient(0, y0, 0, y0 + h0); [[0, v * 1.4 + 0.1], [0.22, v * 2 + 0.34], [0.5, v], [1, v * 0.3]].forEach(([q, n]) => gr.addColorStop(q, grey(n))); g.fillStyle = gr; g.fillRect(x0, y0, w0, h0); };
    metal(-560, -300, 470, 170, 0.2); for (const b of [-540, -420, -300, -180, -104]) metal(b, -304, 15, 178, 0.42); metal(-96, -290, 40, 150, 0.12); fill(g, ellipse(-58, -215, 20, 74), grey(0.34)); fill(g, ellipse(-52, -215, 13, 56), grey(0.14));
    fill(g, [[-186, -300], [-178, -372], [-196, -412], [-104, -412], [-122, -372], [-114, -300]], grey(0.12)); metal(-196, -424, 92, 18, 0.35); fill(g, curve([[-360, -298], [-352, -352], [-316, -368], [-280, -352], [-272, -298]], true), grey(0.5)); fill(g, curve([[-474, -298], [-468, -338], [-444, -350], [-420, -338], [-414, -298]], true), grey(0.3));
    // cab, tender
    fill(g, rect(-740, -388, 190, 288), grey(0.22)); fill(g, rect(-770, -414, 244, 30), grey(0.1)); fill(g, rect(-716, -354, 62, 86), grey(0.9)); fill(g, rect(-638, -354, 62, 86), grey(0.9)); line(g, rect(-730, -250, 170, 130), grey(0.55), 5, { closed: true });
    fill(g, rect(-990, -290, 226, 180), grey(0.17)); line(g, rect(-978, -278, 202, 156), grey(0.5), 5, { closed: true }); fill(g, curve([[-986, -290], [-930, -330], [-860, -344], [-800, -324], [-768, -290]], true), grey(0.05)); for (let i = 0; i < 16; i++) fill(g, ellipse(-970 + i * 12.6, -304 - 26 * Math.sin((i / 15) * 3.1) * hash1(i + 2), 12, 9), grey(0.1 + 0.3 * hash1(i)));
    metal(-990, -116, 950, 30, 0.24); fill(g, [[-46, -120], [14, -6], [-20, -6], [-96, -86], [-96, -120]], grey(0.3)); for (let i = 0; i < 5; i++) line(g, [[-88 + i * 11, -98], [-24 + i * 9, -8]], grey(0.75), 4); fill(g, ellipse(-44, -262, 22, 26), grey(0.85));
    for (const [a, r] of WHEELS) fill(g, ellipse(a, -r, r, r, 0, 40), grey(0.07));
  }), { print: 'dots', edge: 11, dot: 6.4 });
  lay(c, p, x, y);
  at(c, x, y, { s: k }, () => { for (const [a, r] of WHEELS) { line(c, ellipse(a, -r, r - 8, r - 8, 0, 34), '#d9d1bf', 5, { closed: true }); for (let i = 0; i < 8; i++) line(c, [[a, -r], polar([a, -r], turn + i * 0.785, r - 9)], '#d9d1bf', 4.5); fill(c, ellipse(a, -r, r * 0.22, r * 0.22), '#d9d1bf'); } const rod = polar([0, 0], turn, 26); line(c, [[-560 + rod[0], -62 + rod[1]], [-250 + rod[0], -62 + rod[1]]], '#efe8d8', 13, { round: true }); });
}
const WHEELS = [[-560, 62], [-405, 62], [-250, 62], [-128, 38], [-930, 40], [-830, 40], [-690, 40]] as const;

const fit = (c: C2, text: string, font: (px: number) => string, px: number, w: number): number => { c.font = font(px); const m = c.measureText(text).width; const k = Math.min(1, w / m); c.font = font(px * k); return px * k; };
/** Words cut out of paper. size: height of the letters in px. */
export function label(c: C2, text: string, x: number, y: number, size: number, o: { paper?: string; ink?: string; rot?: number; font?: 'sans' | 'serif' | 'mono'; k?: number; seed?: number } = {}): void {
  const { paper = INK.white, ink = INK.black, font = 'sans', k = 1, seed = 1 } = o; if (k <= 0) return;
  c.font = { sans: `900 ${size}px Inter`, serif: `italic 900 ${size}px Playfair`, mono: `700 ${size}px Mono` }[font]; const w = c.measureText(text).width + size * 0.7, h = size * 1.42, e = (i: number) => (hash1(seed * 7 + i) - 0.5) * size * 0.1;
  at(c, x, y, { rot: o.rot, s: 0.7 + 0.3 * thrown(k) }, () => { scrap(c, [[-w / 2 + e(1), -h / 2 + e(2)], [w / 2 + e(3), -h / 2 + e(4)], [w / 2 + e(5), h / 2 + e(6)], [-w / 2 + e(7), h / 2 + e(8)]], paper, { lift: 11 }); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.fillText(text, 0, size * 0.04); });
}
/** A very large word or number printed right on the paper, up to w px wide. k: how far it is printed, from the left. */
export function big(c: C2, text: string, x: number, y: number, size: number, o: { ink?: string; k?: number; w?: number; font?: 'sans' | 'serif' } = {}): void {
  const { ink = INK.black, k = 1, w = 940, font = 'sans' } = o; if (k <= 0) return; c.save(); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const px = fit(c, text, (n) => (font === 'sans' ? `900 ${n}px Inter` : `italic 900 ${n}px Playfair`), size, w), m = c.measureText(text).width; if (k < 1) { c.beginPath(); c.rect(x - m / 2 - 20, y - px * 1.2, (m + 40) * clamp01(k), px * 1.7); c.clip(); } c.fillStyle = ink; c.fillText(text, x, y); c.restore();
}
export interface Mark { /** which line of the headline, and which words of it (from, up to and with) */ line: number; from?: number; to?: number; /** 0 to 1 */ k: number; how?: 'marker' | 'strike' | 'under' }
/** A newspaper's front page, torn off at the bottom, w px wide, its top at y. The paper's name is always made up. */
export function headline(c: C2, x: number, y: number, w: number, o: { name?: string; lines: readonly string[]; marks?: readonly Mark[]; rot?: number; date?: string }): void {
  const { name = 'The Morning Post', lines, marks = [], rot = 0, date = '' } = o, size = w * 0.135, head = w * 0.2, h = head + lines.length * size * 1.08 + w * 0.42;
  at(c, x, y, { rot }, () => {
    scrap(c, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], '#ece4d1', { ragged: 9, seed: 6, lift: 24 }); c.fillStyle = INK.black; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    fit(c, name, (n) => `italic 900 ${n}px Playfair`, w * 0.095, w * 0.86); c.fillText(name, 0, w * 0.115); for (const v of [0.142, 0.172]) line(c, [[-w * 0.46, w * v], [w * 0.46, w * v]], INK.black, 2.5); c.font = `500 ${w * 0.021}px Caslon`; c.fillText(date, 0, w * 0.164);
    lines.forEach((text, i) => {
      const px = fit(c, text, (n) => `900 ${n}px CapSans`, size, w * 0.9), base = head + (i + 0.86) * size * 1.08, m = c.measureText(text).width, x0 = -m / 2; c.fillText(text, 0, base);
      const parts = text.split(' '); for (const q of marks.filter((v) => v.line === i)) { const from = q.from ?? 0, to = q.to ?? parts.length - 1, a = c.measureText(parts.slice(0, from).join(' ') + (from ? ' ' : '')).width, b = c.measureText(parts.slice(0, to + 1).join(' ')).width; if (q.how === 'strike') pencil(c, [[x0 + a - 12, base - px * 0.3], [x0 + (a + b) / 2, base - px * 0.4], [x0 + b + 14, base - px * 0.36]], q.k, { w: 14 }); else if (q.how === 'under') pencil(c, [[x0 + a, base + px * 0.12], [x0 + b, base + px * 0.07]], q.k, { w: 11 }); else marker(c, x0 + a - 6, base - px * 0.82, b - a + 12, px * 0.94, q.k); c.textAlign = 'center'; c.fillStyle = INK.black; c.font = `900 ${px}px CapSans`; }
    });
    const top = head + lines.length * size * 1.08 + w * 0.05; inside(c, rect(-w * 0.46, top, w * 0.92, h - top - w * 0.03), () => { scrap(c, rect(-w * 0.46, top, w * 0.92, h - top), 'news', { lift: 0, seed: 3 }); }); fill(c, rect(w * 0.06, top + w * 0.01, w * 0.36, w * 0.26), '#6d6a66'); at(c, w * 0.24, top + w * 0.27, {}, () => { c.save(); c.beginPath(); c.rect(-w * 0.18, -w * 0.26, w * 0.36, w * 0.26); c.clip(); photo(c, 'houses', 0, w * 0.03, w * 0.32, { print: 'dots' }); c.restore(); });
  });
}
/** A pencil chart on its own axes in a box: `points` 0 to 1 up, drawn with k. */
export function chart(c: C2, x: number, y: number, w: number, h: number, points: readonly number[], k: number, o: { color?: string; axis?: string } = {}): P {
  const axis = o.axis ?? INK.black, at_ = (i: number): P => [x + (w * i) / (points.length - 1), y + h * (1 - points[i])], line_ = curve(points.map((_, i) => at_(i))); pencil(c, [[x, y - 20], [x, y + h], [x + w + 20, y + h]], Math.min(1, k * 3), { color: axis, w: 6 }); pencil(c, line_, clamp01((k - 0.25) / 0.75), { color: o.color ?? INK.red, w: 13 }); const n = Math.min(line_.length - 1, Math.max(0, Math.round(clamp01((k - 0.25) / 0.75) * (line_.length - 1)))); return line_[n];
}
/** A real map: gives the place of [longitude, latitude] on the page. `px` for one degree of latitude. */
export const mapped = (mid: P, px: number, x = 540, y = 760) => ([lon, lat]: P): P => [x + (lon - mid[0]) * Math.cos((mid[1] * Math.PI) / 180) * px, y - (lat - mid[1]) * px];
/** a country or an island cut from coloured paper */
export const land = (c: C2, pts: readonly P[], color: Paper | string = '#e9d9a8', seed = 1): void => scrap(c, pts, color, { ragged: 5, seed, lift: 12 });
/** a railway or a road between places; k 0 to 1 */
export function track(c: C2, pts: readonly P[], k: number, color: string = INK.black): void { if (k <= 0) return; const p = curve(pts, false, 6), n = Math.max(2, Math.round(p.length * clamp01(k))), q = p.slice(0, n); line(c, q, INK.white, 17, { round: true }); line(c, q, color, 6, { round: true }); for (let i = 2; i < q.length - 1; i += 3) { const a = Math.atan2(q[i + 1][1] - q[i - 1][1], q[i + 1][0] - q[i - 1][0]) + Math.PI / 2; line(c, [polar(q[i], a, 12), polar(q[i], a, -12)], color, 5); } }
