import { z } from "zod";
import { HookLetterSchema, type HookLetter } from "./schemas/db/common";
import type { ScriptLine } from "./schemas/db/project";
import { HOOK_MAX_ON_SCREEN_WORDS, HOOK_MAX_SPOKEN_WORDS, countWords } from "./schemas/script";
import { HOOK_LETTERS } from "./schemas/shotlist/parts";

export const MAX_HOOKS = HOOK_LETTERS.length;
/** Hook variants the script step offers to begin with. */
export const DEFAULT_HOOK_COUNT = 3;

/** The body as the person sees it in a text box: one script line per row. */
export const linesToBody = (lines: readonly ScriptLine[]): string => lines.map((l) => l.line).join("\n");

const SENTENCE_BREAK = /(?<=[.!?]["')\]]?)\s+(?=[A-Z0-9"'(\[])/;

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Turns the text of the body box back into script lines. Each row is a line; a row that holds several sentences
 * (a pasted paragraph) is split at the sentence ends. A line that is unchanged keeps its source link.
 */
export function bodyToLines(text: string, previous: readonly ScriptLine[] = []): ScriptLine[] {
  const sources = new Map(previous.flatMap((l) => (l.source_url ? [[norm(l.line), l.source_url] as const] : [])));
  return text
    .split(/\r?\n/)
    .flatMap((row) => row.split(SENTENCE_BREAK))
    .map((row) => row.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .map((line) => {
      const source_url = sources.get(norm(line));
      return source_url ? { line, source_url } : { line };
    });
}

/** The letters a set of `count` hooks uses, in order. */
export const lettersFor = (count: number): HookLetter[] => HOOK_LETTERS.slice(0, Math.max(0, Math.min(count, MAX_HOOKS)));

/** Letters not yet used, in order. */
export const freeLetters = (used: readonly HookLetter[]): HookLetter[] => HOOK_LETTERS.filter((l) => !used.includes(l));

/** The formula name of a hook the person wrote themselves. */
export const OWN_FORMULA = "Own words";

/** A hook as it is edited in the script step. */
export const DraftHookSchema = z.object({
  letter: HookLetterSchema,
  formula: z.string().trim().max(60),
  spoken: z.string().max(400),
  on_screen: z.string().max(200),
});
export type DraftHook = z.infer<typeof DraftHookSchema>;

/** What the script step edits: the hooks, and the body as text (one line per row). */
export const ScriptDraftSchema = z.object({
  hooks: z.array(DraftHookSchema).min(1).max(MAX_HOOKS),
  body: z.string().max(12_000),
});
export type ScriptDraft = z.infer<typeof ScriptDraftSchema>;

/** Gives the hooks the letters A, B, C... in the order they are in (after one was removed, or added). */
export const reletter = <T extends { letter: HookLetter }>(hooks: readonly T[]): T[] =>
  hooks.map((h, i) => ({ ...h, letter: HOOK_LETTERS[i]! }));

const name = (h: { letter: HookLetter }) => `Hook ${HOOK_LETTERS.indexOf(h.letter) + 1}`;

/** What stops this draft being used, in words for the person. Empty means it is ready to go on. */
export function draftProblems(draft: Pick<ScriptDraft, "hooks" | "body">): string[] {
  const out: string[] = [];
  if (bodyToLines(draft.body).length === 0) out.push("Write or paste the body of the script.");
  if (draft.hooks.length === 0) out.push("Add at least one hook.");
  for (const h of draft.hooks) {
    const spoken = countWords(h.spoken);
    if (spoken === 0) out.push(`${name(h)} is empty.`);
    else if (spoken > HOOK_MAX_SPOKEN_WORDS) out.push(`${name(h)} is ${spoken} words. Keep it to ${HOOK_MAX_SPOKEN_WORDS} so it fits the first 3 seconds.`);
    if (countWords(h.on_screen) > HOOK_MAX_ON_SCREEN_WORDS) out.push(`${name(h)}'s on-screen text is over ${HOOK_MAX_ON_SCREEN_WORDS} words.`);
  }
  const spokenSet = draft.hooks.map((h) => h.spoken.trim().toLowerCase()).filter(Boolean);
  if (new Set(spokenSet).size !== spokenSet.length) out.push("Two hooks say the same thing. Make them different.");
  return out;
}
