/** A quote shorter than this proves nothing: "distributed practice" is in hundreds of abstracts. */
export const MIN_QUOTE_WORDS = 6;
export const words = (text: string): string[] =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Every word of a text with where it starts and ends. */
const located = (text: string): { word: string; start: number; end: number }[] =>
  [...text.matchAll(/[\p{L}\p{N}\p{M}]+/gu)].flatMap((m) => words(m[0]).map((word) => ({ word, start: m.index, end: m.index + m[0].length })));

const DOTS = /\.{3,}|…/;

/**
 * Where the quote is in the text, word for word and in one piece, or null. "..." is fine at either end, where a search
 * result cuts off. In the middle it only counts when the text has it in the same place: otherwise something was left
 * out, and that can be the word "not".
 */
export function findQuote(quote: string, text: string, minWords = MIN_QUOTE_WORDS): { start: number; end: number } | null {
  const pieces = quote.split(DOTS).map(words).filter((p) => p.length > 0);
  const wanted = pieces.flatMap((piece, p) => piece.map((word, w) => ({ word, afterDots: p > 0 && w === 0 })));
  if (wanted.length < minWords) return null;
  const all = located(text);
  const dotsBefore = (i: number): boolean => DOTS.test(text.slice(all[i - 1]!.end, all[i]!.start));
  const at = all.findIndex((_, i) => wanted.every(({ word, afterDots }, k) => all[i + k]?.word === word && (!afterDots || dotsBefore(i + k))));
  return at < 0 ? null : { start: all[at]!.start, end: all[at + wanted.length - 1]!.end };
}

export const quoteIsIn = (quote: string, text: string): boolean => findQuote(quote, text) !== null;
