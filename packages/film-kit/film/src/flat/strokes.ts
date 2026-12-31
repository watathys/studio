// Letters made of single pen strokes, for styles that write with the thing they draw with (a pen, a light). Each letter
// sits in a box 10 high (0 at the top, 10 on the line); `writing()` gives the strokes of a word as lines of points.
import { lengthOf, part, svg, type P } from './pen';

const A: Record<string, readonly [number, string]> = {
  A: [7, 'M0 10L3.5 0L7 10M1.3 6.6H5.7'], B: [6, 'M0 0V10M0 0C5 -.4 6 4.4 0 4.7C7.6 4.6 7.4 10.4 0 10'], C: [7, 'M6.6 1.8C4 -1.4 0 .6 0 5C0 9.6 4.2 11.2 6.8 8.2'],
  D: [6.6, 'M0 0V10M0 0C8.8 -.2 8.8 10.2 0 10'], E: [5.4, 'M5.2 0H0V10H5.4M0 4.8H4.4'], F: [5.2, 'M5.2 0H0V10M0 4.8H4.2'], G: [7, 'M6.6 1.8C4 -1.4 0 .6 0 5C0 10.6 6.8 11.6 6.8 5.6H4'],
  H: [6.4, 'M0 0V10M6.4 0V10M0 4.8H6.4'], I: [1, 'M.5 0V10'], J: [4.6, 'M4.4 0V7C4.4 10.8 .6 10.8 0 8'], K: [6, 'M0 0V10M5.6 0L0 5.6M2 4L6 10'], L: [5, 'M0 0V10H5'],
  M: [8, 'M0 10L.8 0L4 7L7.2 0L8 10'], N: [6.6, 'M0 10V0L6.6 10V0'], O: [7.4, 'M3.7 0C-1.2 0 -1.2 10 3.7 10C8.6 10 8.6 0 3.7 0'], P: [6, 'M0 10V0C7.8 -.4 7.8 5.8 0 5.6'],
  Q: [7.6, 'M3.7 0C-1.2 0 -1.2 10 3.7 10C8.6 10 8.6 0 3.7 0M4.8 7.2L7.8 10.8'], R: [6.2, 'M0 10V0C7.6 -.4 7.6 5.4 0 5.2M2.8 5.2L6.2 10'], S: [6, 'M5.6 1.4C3.6 -.8 0 -.2 .2 2.6C.4 5.4 5.8 4.4 5.8 7.4C5.8 10.6 1.6 10.8 0 8.4'],
  T: [6.4, 'M0 0H6.4M3.2 0V10'], U: [6.4, 'M0 0V6.4C0 11.2 6.4 11.2 6.4 6.4V0'], V: [6.8, 'M0 0L3.4 10L6.8 0'], W: [9, 'M0 0L2 10L4.5 2.6L7 10L9 0'], X: [6.4, 'M0 0L6.4 10M6.4 0L0 10'], Y: [6.4, 'M0 0L3.2 4.8L6.4 0M3.2 4.8V10'], Z: [6, 'M0 0H6L0 10H6'],
  0: [6.4, 'M3.2 0C-1 0 -1 10 3.2 10C7.4 10 7.4 0 3.2 0'], 1: [2.6, 'M0 2L2 0V10'], 2: [5.8, 'M.2 2C1 -.8 5.8 -.6 5.4 2.8C5 5.4 1.6 7 0 10H5.8'], 3: [5.6, 'M.2 .8C3 -1.2 6 1.2 4.6 3.4C4 4.4 3 4.6 1.8 4.6C7 4.6 6.6 10 2.6 10C1.4 10 .4 9.4 0 8.6'],
  4: [6, 'M4.4 10V0L0 7H6'], 5: [5.6, 'M5.2 0H.8L.4 4.4C3 3 5.8 4.4 5.6 7C5.4 10.4 1.4 10.8 0 8.8'], 6: [5.8, 'M5 .4C1.6 .6 0 4 0 6.8C0 11 5.8 11 5.8 7.2C5.8 3.8 1 3.6 .2 6.6'], 7: [5.6, 'M0 0H5.6L2 10'],
  8: [5.8, 'M2.9 4.6C-.4 4.2 0 0 2.9 0C5.8 0 6.2 4.2 2.9 4.6C-1 5 -.8 10 2.9 10C6.6 10 6.8 5 2.9 4.6'], 9: [5.8, 'M5.6 3.4C4.8 6.4 0 6.2 0 2.8C0 -1 5.8 -1 5.8 3.2C5.8 6 4.2 9.4 .8 9.6'],
  '.': [1, 'M.4 9.6L.6 10'], ',': [1.4, 'M1 9.2L.2 11.6'], '!': [1, 'M.5 0V7M.4 9.6L.6 10'], '?': [5, 'M0 1.8C.6 -1 5.4 -.4 4.8 2.6C4.4 4.4 2.4 4.6 2.4 7M2.3 9.6L2.5 10'], "'": [1, 'M.6 0L.4 2.4'], '-': [4, 'M0 5.4H4'], ':': [1, 'M.4 3L.6 3.4M.4 9L.6 9.4'], '&': [7, 'M7 10L1.6 3.4C0 .2 5 -1.2 4.6 2C4.2 4.4 0 5 0 7.6C0 10.8 5 11 6.6 6'],
};
const cache = new Map<string, P[][]>();
const letter = (ch: string): P[][] => { if (!cache.has(ch)) cache.set(ch, svg(A[ch][1], 0.8)); return cache.get(ch)!; };

export interface Written { strokes: P[][]; width: number }
/** `size` is the height of a letter; the word starts at (x, y), y on its line */
export function writing(text: string, x: number, y: number, size: number, gap = 2.2): Written {
  const k = size / 10, strokes: P[][] = [];
  let at = 0;
  for (const ch of text.toUpperCase()) {
    if (ch === ' ') { at += 4.4; continue; }
    if (!A[ch]) continue;
    for (const s of letter(ch)) strokes.push(s.map((p) => [x + (at + p[0]) * k, y - size + p[1] * k] as P));
    at += A[ch][0] + gap;
  }
  return { strokes, width: Math.max(0, at - gap) * k };
}
/** the same, in the middle of x */
export const writtenAt = (text: string, x: number, y: number, size: number, gap?: number): Written => { const w = writing(text, 0, y, size, gap).width; return writing(text, x - w / 2, y, size, gap); };
/** the first k (0 to 1) of the strokes, as one pen would write them */
export function written(strokes: readonly P[][], k: number): P[][] {
  const total = strokes.reduce((a, s) => a + lengthOf(s), 0);
  let left = total * k;
  const out: P[][] = [];
  for (const s of strokes) { const l = lengthOf(s); if (left <= 0) break; out.push(left >= l ? s : part(s, 0, left / l)); left -= l; }
  return out;
}
