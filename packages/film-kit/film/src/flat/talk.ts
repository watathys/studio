// The narration as words with times. A real film imports `voice/words.json`; a sample film writes its lines here.
import { clamp01 } from '../core/util';
import type { Word } from '../types';

/** [text, from, to] in seconds: the words share the time by their length. */
export function talk(lines: readonly (readonly [string, number, number])[]): Word[] {
  return lines.flatMap(([text, from, to]) => {
    const parts = text.split(' '), size = parts.map((p) => p.length + 2), total = size.reduce((a, b) => a + b, 0);
    let gone = 0;
    return parts.map((p, i) => {
      const m = /^(.*?)([.,!?;:…]*)$/.exec(p)!, s = from + ((to - from) * gone) / total;
      gone += size[i];
      return { w: m[1], p: m[2], s, e: from + ((to - from) * gone) / total - 0.02 };
    });
  });
}
/** how far a caption has come in: 0 to 1 over `time` seconds */
export const inside = (since: number, time = 0.12): number => clamp01(since / time);
