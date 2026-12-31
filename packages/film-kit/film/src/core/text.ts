// Lettering on pages and screens, for every way of drawing.
import { clamp01 } from './util';

type C2 = CanvasRenderingContext2D;
const INK = '#23212a';

/**
 * Words on a page or a screen that never run off it: they wrap at `maxW`, and a word longer than that makes the lettering smaller.
 * `shown` 0 to 1 types them out (the lines do not jump while it does). Returns the y of the line after the last one.
 */
export function lines(c: C2, words: string, x: number, y: number, size: number, maxW: number, o: { color?: string; font?: string; weight?: number; lead?: number; shown?: number } = {}): number {
  const { color = INK, font = 'Inter', weight = 600, lead = 1.3, shown = 1 } = o;
  const all = words.split(/\s+/).filter(Boolean);
  const setFont = (px: number) => { c.font = `${weight} ${px}px ${font}`; };
  let px = size;
  for (setFont(px); px > 8 && all.some((w) => c.measureText(w).width > maxW); setFont(px)) px -= 2;
  const rows = all.reduce<string[]>((done, w) => {
    const last = done.at(-1), longer = last === undefined ? w : `${last} ${w}`;
    return last !== undefined && c.measureText(longer).width <= maxW ? [...done.slice(0, -1), longer] : [...done, w];
  }, []);
  c.fillStyle = color; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  let left = Math.round(clamp01(shown) * rows.join('').length);
  rows.forEach((row, i) => { c.fillText(row.slice(0, Math.max(0, left)), x, y + i * px * lead); left -= row.length; });
  return y + rows.length * px * lead;
}
