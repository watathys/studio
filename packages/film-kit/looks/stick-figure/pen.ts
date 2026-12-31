// The pen: a round felt tip in an unsteady hand. The line is drawn again every few frames, so it lives.
import { clock } from '../core/gl';
import { clamp01, hash1 } from '../core/util';
import { brush, curve, fill, part, resample, lengthOf, shaky, type C2, type P } from '../flat/pen';

export const INK = '#17161a', RED = '#e8352b', PAPER = '#fdfcf8';
const REDRAWN_EVERY = 3, STEP = 9;

export interface Pen {
  /** the width of the tip, px */
  w?: number;
  color?: string;
  seed?: number;
  /** 0 to 1: how much of the line is drawn; `from` rubs out its start */
  k?: number;
  from?: number;
  /** px the hand is off */
  wild?: number;
  /** go smoothly through the points */
  round?: boolean;
}
const boil = (seed: number) => seed + Math.floor(clock.drawing / REDRAWN_EVERY) * 17.3;

export function pen(c: C2, pts: readonly P[], o: Pen = {}): void {
  const { w = 13, color = INK, seed = 1, k = 1, from = 0, wild = 3, round = false } = o;
  if (k <= from || pts.length < 2) return;
  const path = round ? curve(pts) : pts, n = Math.max(2, Math.ceil(lengthOf(path) / STEP)), now = boil(seed);
  const line = part(shaky(resample(path, n), wild, now), from, k);
  if (line.length < 2) return;
  brush(c, line, color, (u) => w * (0.86 + 0.2 * Math.sin(u * 9 + now) * 0.5 + 0.14 * hash1(Math.floor(u * 12) + now)));
}
/** a closed shape in one colour, a little outside its line like a child fills it */
export function blot(c: C2, pts: readonly P[], color: string, o: { seed?: number; wild?: number; round?: boolean } = {}): void {
  fill(c, shaky(o.round ? curve(pts, true) : pts, o.wild ?? 4, boil(o.seed ?? 3)), color);
}
/** hatching inside a box: how a pen makes grey. k: how much is done */
export function hatch(c: C2, x: number, y: number, w: number, h: number, o: Pen & { gap?: number } = {}): void {
  const gap = o.gap ?? 26, n = Math.floor((w + h) / gap), k = o.k ?? 1;
  for (let i = 1; i < n; i++) {
    const s = i * gap, a: P = [x + Math.min(s, w), y + Math.max(0, s - w)], b: P = [x + Math.max(0, s - h), y + Math.min(s, h)];
    pen(c, [a, b], { w: 6, wild: 2, ...o, seed: (o.seed ?? 1) + i, k: clamp01(k * n - i) });
  }
}
