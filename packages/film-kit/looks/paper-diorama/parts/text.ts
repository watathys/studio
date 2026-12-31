// Fits a sign's words into its board: the biggest size whose lines all fit, never breaking a word.
export interface Fitted { size: number; lines: string[] }

/** `measure` gives a line's width at a font size of 1 px. */
export function fitText(words: string, w: number, h: number, measure: (line: string) => number, lineHeight = 1.12, max = 190): Fitted {
  const all = words.trim().split(/\s+/);
  let best: Fitted = { size: 0, lines: [words] };
  for (let n = 1; n <= Math.min(5, all.length); n++) {
    const lines = wrap(all, n, measure);
    const wide = Math.max(...lines.map(measure));
    const size = Math.min(max, w / wide, h / (lines.length * lineHeight));
    if (size > best.size) best = { size, lines };
  }
  return best;
}

/** Split into at most n lines whose longest is as short as can be. */
function wrap(words: readonly string[], n: number, measure: (line: string) => number): string[] {
  if (n === 1 || words.length === 1) return [words.join(" ")];
  let best: string[] = [words.join(" ")];
  let width = Infinity;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), ...wrap(words.slice(i), n - 1, measure)];
    const w = Math.max(...lines.map(measure));
    if (w < width) [best, width] = [lines, w];
  }
  return best;
}

/** Measures with a canvas context at 100 px. */
export const measurer = (ctx: { font: string; measureText(s: string): TextMetrics }, font: (px: number) => string) => (line: string): number => {
  ctx.font = font(100);
  return ctx.measureText(line).width / 100;
};
