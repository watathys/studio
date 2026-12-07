import type { CaptionWord, Part } from "@lore/shared";

/** A punch line, in seconds from the start of its part. No sting may play inside it. */
export type PunchWindow = { part: Part; start: number; end: number; text: string };

/** A sentence this short after a longer one is a punch line (the same rule the voice step uses for its beat). */
export const PUNCH_MAX_WORDS = 4;
/** The window runs this long past the last word, so a sting cannot sit just after the line either. */
export const PUNCH_TAIL_S = 0.6;

const endsSentence = (w: string) => /[.!?…]["')\]]*$/.test(w);

/**
 * Where the punch lines are: a short sentence after a longer one, and the last sentence of the body
 * (a story ends on its punch). Captions keep the script's punctuation, which is how sentences are found.
 */
export function punchLineWindows(captions: readonly CaptionWord[]): PunchWindow[] {
  const parts = new Map<Part, CaptionWord[]>();
  for (const c of captions) {
    const part = c.part ?? "body";
    parts.set(part, [...(parts.get(part) ?? []), c]);
  }

  const out: PunchWindow[] = [];
  for (const [part, all] of parts) {
    const words = [...all].sort((a, b) => a.s - b.s);
    const sentences: CaptionWord[][] = [];
    let current: CaptionWord[] = [];
    for (const w of words) {
      current.push(w);
      if (endsSentence(w.w)) {
        sentences.push(current);
        current = [];
      }
    }
    if (current.length) sentences.push(current);

    sentences.forEach((s, i) => {
      const prev = sentences[i - 1];
      const shortAfterLong = i > 0 && s.length <= PUNCH_MAX_WORDS && prev !== undefined && prev.length > PUNCH_MAX_WORDS;
      const bodyEnding = part === "body" && i === sentences.length - 1 && sentences.length > 1;
      if (!shortAfterLong && !bodyEnding) return;
      out.push({ part, start: s[0]!.s, end: s.at(-1)!.e + PUNCH_TAIL_S, text: s.map((w) => w.w).join(" ") });
    });
  }
  return out;
}

export const inWindow = (windows: readonly PunchWindow[], part: Part, at: number): PunchWindow | undefined =>
  windows.find((w) => w.part === part && at >= w.start && at <= w.end);
