import { z } from "zod";
import type { TtsPart } from "./format-for-tts";

/** ElevenLabs "with timestamps" alignment: one entry per character. */
export const CharAlignmentSchema = z.object({
  characters: z.array(z.string()),
  character_start_times_seconds: z.array(z.number()),
  character_end_times_seconds: z.array(z.number()),
});
export type CharAlignment = z.infer<typeof CharAlignmentSchema>;

export type Timed = { w: string; s: number; e: number };
/** A plain approved word with its timing and sentence number. */
export type AlignedWord = Timed & { sentence: number };

export class AlignmentMismatchError extends Error {
  constructor(
    readonly part: string,
    readonly expected: number,
    readonly got: number,
  ) {
    super(`${part}: expected ${expected} spoken words from the alignment, got ${got}`);
    this.name = "AlignmentMismatchError";
  }
}

const MIN_WORD_S = 0.02;

/**
 * Character timings to spoken-word timings. Audio tags like "[curious]" are
 * dropped. A word runs from its first character's start to its last
 * character's end. Zero-length words get a tiny length (they break leveling).
 */
export function alignmentToWords(a: CharAlignment): Timed[] {
  const { characters: ch, character_start_times_seconds: st, character_end_times_seconds: en } = a;
  if (ch.length !== st.length || ch.length !== en.length) throw new Error("alignment arrays differ in length");

  const words: Timed[] = [];
  let cur: Timed | null = null;
  let inTag = false;
  const flush = () => {
    if (cur) words.push(cur);
    cur = null;
  };

  for (let i = 0; i < ch.length; i++) {
    const c = ch[i]!;
    if (c === "[") {
      flush();
      inTag = true;
      continue;
    }
    if (inTag) {
      if (c === "]") inTag = false;
      continue;
    }
    if (/\s/.test(c)) {
      flush();
      continue;
    }
    if (!cur) cur = { w: c, s: st[i]!, e: en[i]! };
    else {
      cur.w += c;
      cur.e = Math.max(cur.e, en[i]!);
    }
  }
  flush();

  return words.map((w) => ({ ...w, e: w.e > w.s ? w.e : w.s + MIN_WORD_S }));
}

/**
 * Maps spoken-word timings back onto the plain approved words, so captions use
 * the approved text. A word that became several spoken words spans all of them.
 */
export function mapToApprovedWords(part: TtsPart, spoken: readonly Timed[]): AlignedWord[] {
  const expected = part.words.reduce((n, w) => n + w.spokenCount, 0);
  if (expected !== spoken.length) throw new AlignmentMismatchError(part.part, expected, spoken.length);

  let i = 0;
  return part.words.map((w) => {
    const first = spoken[i]!;
    const last = spoken[i + w.spokenCount - 1]!;
    i += w.spokenCount;
    return { w: w.word, s: first.s, e: last.e, sentence: w.sentence };
  });
}
