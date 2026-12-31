// The narration as the film's clock: every shot and action hangs on the start of a word.
import type { Word } from '../types';

/** Every time in a film comes from the voice: W(i) is the start of word i (its number in voice/index.txt). */
export function voiceClock(words: Word[]) {
  const WORDS = words.map((w, i) => (i ? w : { ...w, s: -0.05 }));
  return {
    WORDS,
    W: (i: number) => WORDS[i].s,
    /** it loops: the last word ends about 0.3 s before the last frame, no outro */
    DURATION: Math.round((WORDS[WORDS.length - 1].e + 0.27) * 30) / 30,
  };
}
