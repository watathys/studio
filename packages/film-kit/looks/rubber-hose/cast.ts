// The cast is the furniture: any thing with a face gets hose arms, white gloves and big shoes. Give `thing()` a body to draw
// and it does the rest. Black and white only; the sets are grey.
import { lerp } from '../core/util';
import { at, curve, ellipse, fill, hose, line, polar, dirOf, type C2, type P } from '../flat/pen';
import { dip, sway } from './swing';

export const BLACK = '#0d0a09', WHITE = '#fbf8f1', GREY = '#a9a29a', LIGHT = '#d9d4ca', DARK = '#57504a';
const INKED = 8;
/** a shape with its ink line */
export function cel(c: C2, pts: readonly P[], color: string, o: { round?: boolean; w?: number } = {}): void {
  const path = o.round === false ? pts : curve(pts, true);
  fill(c, path, color); line(c, path, BLACK, o.w ?? INKED, { closed: true });
}

export interface Mug { eyes?: 'open' | 'happy' | 'wide' | 'tired' | 'wink'; look?: P; mouth?: 'grin' | 'yell' | 'smirk' | 'o' | 'flat'; /** 0 to 1: how far the mouth is open now */ talk?: number }
/** pie eyes and a mouth; (x, y) is between the eyes, s about a third of the body's width */
export function mug(c: C2, x: number, y: number, s: number, m: Mug): void {
  const { eyes = 'open', look = [0.2, 0], mouth = 'grin', talk = 1 } = m;
  for (const d of [-1, 1]) {
    const ex = x + d * s * 0.36, tall = eyes === 'wide' ? 0.66 : 0.54;
    if (eyes === 'happy' || (eyes === 'wink' && d < 0)) { line(c, ellipse(ex, y + s * 0.1, s * 0.27, s * 0.36, 0, 14, Math.PI * 1.1, Math.PI * 1.9), BLACK, s * 0.1); continue; }
    fill(c, ellipse(ex, y, s * 0.31, s * tall), WHITE); line(c, ellipse(ex, y, s * 0.31, s * tall), BLACK, s * 0.055, { closed: true });
    const px = ex + look[0] * s * 0.12, py = y + s * 0.1 + look[1] * s * 0.24, r: P = [s * 0.17, s * 0.33];
    c.beginPath(); c.moveTo(px, py); c.ellipse(px, py, r[0], r[1], 0, -0.25, Math.PI * 1.62); c.closePath(); c.fillStyle = BLACK; c.fill();
    if (eyes === 'tired') { fill(c, [...ellipse(ex, y, s * 0.34, s * (tall + 0.03), 0, 14, Math.PI, Math.PI * 2)], LIGHT); line(c, [[ex - s * 0.33, y], [ex + s * 0.33, y]], BLACK, s * 0.06); }
    line(c, ellipse(ex, y - s * (tall + (eyes === 'wide' ? 0.3 : 0.16)), s * 0.24, s * 0.12, d * 0.2, 10, Math.PI * 1.1, Math.PI * 1.9), BLACK, s * 0.075);
  }
  const my = y + s * 0.78;
  if (mouth === 'flat') { line(c, [[x - s * 0.4, my], [x + s * 0.4, my + s * 0.04]], BLACK, s * 0.08); return; }
  if (mouth === 'smirk') { line(c, [[x - s * 0.36, my], [x, my + s * 0.14], [x + s * 0.44, my - s * 0.1]], BLACK, s * 0.08, { round: true }); return; }
  if (mouth === 'o') { cel(c, ellipse(x, my + s * 0.12, s * 0.2, s * 0.28 * lerp(0.6, 1, talk)), BLACK); return; }
  const w = s * (mouth === 'yell' ? 0.62 : 0.6), d = s * (mouth === 'yell' ? 1.02 : 0.52) * lerp(0.45, 1, talk), open: P[] = mouth === 'yell' ? ellipse(x, my + d * 0.4, w, d * 0.62, 0, 22) : [[x - w, my - s * 0.08], [x - w * 0.4, my + s * 0.05], [x + w * 0.4, my + s * 0.05], [x + w, my - s * 0.08], [x + w * 0.6, my + d * 0.7], [x, my + d], [x - w * 0.6, my + d * 0.7]];
  const path = curve(open, true); fill(c, path, BLACK); c.save(); c.beginPath(); path.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.clip();
  fill(c, ellipse(x + s * 0.06, my + d * 0.95, w * 0.62, d * 0.42), GREY); if (mouth !== 'yell') fill(c, [[x - w, my - s * 0.12], [x + w, my - s * 0.12], [x + w, my + s * 0.13], [x - w, my + s * 0.13]], WHITE); c.restore();
  if (mouth === 'grin') for (const e of [-1, 1]) line(c, ellipse(x + e * w * 1.02, my - s * 0.1, s * 0.1, s * 0.1, 0, 8, e < 0 ? 2.2 : -1.2, e < 0 ? 4.4 : 1), BLACK, s * 0.06);
}

/** a white glove at the end of an arm that came from `from`. hand: open, fist, point */
export function glove(c: C2, p: P, from: P, r: number, hand: 'open' | 'fist' | 'point' = 'open', flip = 1): void {
  at(c, p[0], p[1], { rot: dirOf(from, p) + Math.PI / 2 }, () => {
    cel(c, ellipse(0, r * 0.42, r * 0.62, r * 0.3), WHITE, { w: r * 0.13 });
    const finger = (a: number, l: number, w: number) => { const e = polar([0, -r * 0.3], a - Math.PI / 2, l); line(c, [[0, -r * 0.3], e], BLACK, w + r * 0.26); return () => line(c, [[0, -r * 0.3], e], WHITE, w); };
    const on = (hand === 'fist' ? [] : hand === 'point' ? [finger(0, r * 1.5, r * 0.42)] : [finger(-0.55, r * 1.15, r * 0.42), finger(0, r * 1.3, r * 0.42), finger(0.52, r * 1.1, r * 0.42)]);
    const thumb = finger(-1.5 * flip, r * 1.02, r * 0.4);
    cel(c, ellipse(0, -r * 0.3, r * 0.68, r * 0.68), WHITE, { w: r * 0.13 }); thumb(); on.forEach((f) => f());
    for (const d of [-0.24, 0, 0.24]) line(c, [[d * r, -r * 0.5], [d * r, -r * 0.12]], BLACK, r * 0.09);
  });
}
export function shoe(c: C2, p: P, s: number, side: number, up = 0): void {
  at(c, p[0], p[1], { rot: -up * side * 0.5, sx: side }, () => { cel(c, [[-s * 0.35, -s * 0.05], [-s * 0.3, -s * 0.46], [s * 0.1, -s * 0.5], [s * 0.75, -s * 0.42], [s * 1.05, -s * 0.1], [s * 0.9, s * 0.02], [-s * 0.3, s * 0.02]], BLACK); line(c, [[s * 0.35, -s * 0.36], [s * 0.7, -s * 0.28]], WHITE, s * 0.09); });
}

export interface Thing {
  /** the middle of the feet, the body's height and half width; the body is drawn from y = 0 (its bottom) up */
  x: number; y: number; h: number; w: number;
  t: number;
  lag?: number;
  face?: Mug;
  /** where the face is, 0 to 1 of the body's height, and its size (0.4 of the width) */
  faceAt?: number; faceSize?: number;
  /** legs in px (0: none), and where the hands are: out and up from the shoulder in px */
  legs?: number; left?: P; right?: P;
  hands?: 'open' | 'fist' | 'point';
  /** where the arms leave the body, 0 to 1 of its height */
  armsAt?: number;
  /** -1 or 1: walks or struts that way; 0 bounces on the spot */
  strut?: number;
  /** how much it bounces, 1 is usual */
  pep?: number;
  arms?: boolean;
}
/** Anything alive. `body` draws it black-lined, standing on (0, 0), h high and 2w wide. */
export function thing(c: C2, o: Thing, body: (c: C2) => void): void {
  const { x, y, h, w, t, lag = 0, legs = h * 0.35, pep = 1, face = {} } = o, d = dip(t, lag) * pep, s = sway(t, lag) * pep, low = legs * 0.3 * d, by = y - legs + low, sq = 1 + 0.1 * (d - 0.4) * pep;
  const lift = (k: number) => Math.max(0, k * s) * legs * 0.42, lean = s * 0.07;
  if (legs > 0) for (const k of [-1, 1]) {
    const hip: P = [x + k * w * 0.42 + s * 6, by - 6], step = (o.strut ?? 0) * s * k * w * 0.5, f: P = [x + k * w * 0.55 + step, y - lift(k)];
    line(c, hose(hip, [f[0] - k * 4, f[1] - 20], k * (12 + low * 0.9 + lift(k) * 0.6)), BLACK, Math.max(12, h * 0.045)); shoe(c, f, Math.max(34, h * 0.13), o.strut || k, lift(k) / (legs || 1));
  }
  const place = (px: number, up: number): P => { const a = lean, cx = px * sq, cy = -up / sq; return [x + s * w * 0.1 + cx * Math.cos(a) - cy * Math.sin(a), by + cx * Math.sin(a) + cy * Math.cos(a)]; };
  const arm = (k: number, off: P) => { const sh = place(k * w * 0.9, h * (o.armsAt ?? 0.5)), e: P = [sh[0] + off[0] + s * 16, sh[1] - off[1] + d * 18]; line(c, hose(sh, e, -k * (30 + 20 * d) * (off[1] > 0 ? -1 : 1)), BLACK, Math.max(12, h * 0.045)); return () => glove(c, e, [lerp(e[0], sh[0], 0.4) - k * 24, lerp(e[1], sh[1], 0.4)], Math.max(28, h * 0.1), o.hands, k); };
  const rest: P = [w * 0.7, -h * 0.25], hands = o.arms === false ? [] : [arm(-1, o.left ?? [-rest[0], rest[1]]), arm(1, o.right ?? rest)];
  at(c, x + s * w * 0.1, by, { rot: lean, sx: sq, sy: 1 / sq }, () => { body(c); mug(c, 0, -h * (o.faceAt ?? 0.62), w * (o.faceSize ?? 0.8), face); });
  hands.forEach((f) => f());
}

// ---------------------------------------------------- bodies to put in thing() --

export const potBody = (h: number, w: number) => (c: C2): void => {
  line(c, [[w * 0.8, -h * 0.72], [w * 1.62, -h * 0.66], [w * 1.5, -h * 0.26], [w * 0.95, -h * 0.2]], BLACK, w * 0.3, { round: true });
  cel(c, [[-w * 0.9, -h * 0.34], [-w * 1.5, -h * 0.62], [-w * 1.72, -h * 0.9], [-w * 1.4, -h * 0.9], [-w * 1.18, -h * 0.68], [-w * 0.74, -h * 0.56]], LIGHT);
  cel(c, [[-w * 1.02, 0], [-w * 0.92, -h * 0.4], [-w * 0.66, -h * 0.84], [w * 0.66, -h * 0.84], [w * 0.92, -h * 0.4], [w * 1.02, 0]], LIGHT, { round: false });
  fill(c, [[-w * 0.84, -h * 0.05], [-w * 0.76, -h * 0.4], [-w * 0.56, -h * 0.78], [-w * 0.38, -h * 0.78], [-w * 0.54, -h * 0.4], [-w * 0.6, -h * 0.05]], WHITE);
  cel(c, [[-w * 0.78, -h * 0.83], [-w * 0.6, -h * 0.96], [w * 0.6, -h * 0.96], [w * 0.78, -h * 0.83]], BLACK, { round: false }); cel(c, ellipse(0, -h * 1.01, w * 0.17, w * 0.17), BLACK);
};
export const clockBody = (h: number) => (c: C2): void => {
  const r = h / 2; for (const k of [-1, 1]) { cel(c, ellipse(k * r * 0.52, -h * 0.98, r * 0.42, r * 0.3, k * 0.5), DARK); line(c, [[k * r * 0.4, -h * 0.86], [k * r * 0.52, -h * 0.98]], BLACK, 12); }
  cel(c, ellipse(0, -r, r, r), DARK, { w: 12 }); cel(c, ellipse(0, -r, r * 0.84, r * 0.84), WHITE);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; line(c, [polar([0, -r], a, r * 0.68), polar([0, -r], a, r * 0.77)], BLACK, i % 3 ? 5 : 11); }
};
export const toastBody = (h: number, w: number) => (c: C2): void => {
  const out: P[] = [[-w * 0.82, 0], [-w * 0.86, -h * 0.55], [-w * 1.02, -h * 0.72], [-w * 0.84, -h * 0.98], [-w * 0.3, -h * 1.02], [w * 0.3, -h * 1.02], [w * 0.84, -h * 0.98], [w * 1.02, -h * 0.72], [w * 0.86, -h * 0.55], [w * 0.82, 0]];
  cel(c, out, DARK); fill(c, curve(out.map(([a, b]) => [a * 0.84, -h * 0.5 + (b + h * 0.5) * 0.86] as P), true), WHITE);
};
export const eggBody = (h: number, w: number) => (c: C2): void => { cel(c, [[-w, -h * 0.36], [-w * 0.78, -h * 0.72], [0, -h], [w * 0.78, -h * 0.72], [w, -h * 0.36], [w * 0.62, -h * 0.04], [0, 0], [-w * 0.62, -h * 0.04]], WHITE); };
export const cupBody = (h: number, w: number) => (c: C2): void => { line(c, [[w * 0.8, -h * 0.75], [w * 1.5, -h * 0.68], [w * 1.36, -h * 0.28], [w * 0.7, -h * 0.24]], BLACK, w * 0.24, { round: true }); cel(c, [[-w, -h], [-w * 0.86, -h * 0.4], [-w * 0.5, 0], [w * 0.5, 0], [w * 0.86, -h * 0.4], [w, -h]], WHITE, { round: false }); cel(c, ellipse(0, -h, w, w * 0.22), DARK); };
