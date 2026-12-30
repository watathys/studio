import { HOOK_SECONDS, WORDS_PER_SECOND, countWords, type ScriptLine } from "@lore/shared";
import { normalizeUrl } from "../generate-json";

export const MAX_WORDS_PER_LINE = 22;
/** Allowed distance from the target word count. */
export const WORD_COUNT_TOLERANCE = 0.15;

/** Words in the body: the short minus the fixed hook, at the spoken pace. */
export const targetBodyWords = (lengthS: number): number =>
  Math.round(Math.max(lengthS - HOOK_SECONDS, 10) * WORDS_PER_SECOND);

const SIGN_OFF = [
  /\band that'?s the (market )?lore\b/i,
  /\bmarket lore\b/i,
  /\bfollow (me|us|for)\b/i,
  /\bsubscribe\b/i,
  /\blike and (follow|subscribe)\b/i,
  /\bthanks? for watching\b/i,
  /\bsee you (next|in the)\b/i,
  /\buntil next time\b/i,
  /\bstay tuned\b/i,
  /\bthe end\W*$/i,
];

const NARRATES_PICTURE = [
  /\b(as )?you can see\b/i,
  /\bwatch (this|as|how)\b/i,
  /\blook at (this|that|the)\b/i,
  /\bhere we (see|have)\b/i,
  /\bon (the )?screen\b/i,
  /\bin (this|the) (video|clip|shot|frame)\b/i,
  /\bas shown\b/i,
];

/** Counts sentence ends: punctuation followed by a space and a new sentence, or the end. */
export function countSentences(line: string): number {
  const text = line.trim().replace(/\.{2,}|…/g, "\u2026");
  const ends = text.match(/[.!?\u2026]+["')\]\u201d]*(?=\s+["\u201c(]?[A-Z0-9]|\s*$)/g);
  return Math.max(ends?.length ?? 0, 1);
}

export const hasSignOff = (line: string): boolean => SIGN_OFF.some((re) => re.test(line));

type Options = {
  lengthS: number;
  /** Story / explainer / brand: every line needs a source_url found by the search tool. */
  requireSources: boolean;
  /** URLs the search tool actually returned. Skipped when not provided. */
  allowedUrls?: ReadonlySet<string>;
};

/** Problems with a line on its own (shared by full scripts and single-line regeneration). */
export function lineProblems(line: string, label: string): string[] {
  const out: string[] = [];
  const words = countWords(line);
  if (words > MAX_WORDS_PER_LINE) out.push(`${label}: ${words} words, max ${MAX_WORDS_PER_LINE}. Split the idea or cut.`);
  if (countSentences(line) > 1) out.push(`${label}: more than one sentence. One idea per line.`);
  if (hasSignOff(line)) out.push(`${label}: reads as a sign-off or outro. Remove it.`);
  if (NARRATES_PICTURE.some((re) => re.test(line))) {
    out.push(`${label}: narrates what the viewer sees. Say something the picture cannot.`);
  }
  return out;
}

/** Everything about a script that can be checked without a model. */
export function validateScript(lines: readonly ScriptLine[], opts: Options): string[] {
  const out: string[] = [];

  lines.forEach((l, i) => {
    out.push(...lineProblems(l.line, `Line ${i + 1}`));

    if (opts.requireSources) {
      if (!l.source_url) out.push(`Line ${i + 1}: missing source_url.`);
      else if (opts.allowedUrls && !opts.allowedUrls.has(normalizeUrl(l.source_url))) {
        out.push(
          `Line ${i + 1}: source_url ${l.source_url} was not returned by the web search. Use a URL from your search results.`,
        );
      }
    }
  });

  const total = lines.reduce((n, l) => n + countWords(l.line), 0);
  const target = targetBodyWords(opts.lengthS);
  const min = Math.round(target * (1 - WORD_COUNT_TOLERANCE));
  const max = Math.round(target * (1 + WORD_COUNT_TOLERANCE));
  if (total < min || total > max) {
    out.push(`Total is ${total} words. A ${opts.lengthS}s short needs ${min}-${max} (aim for ${target}).`);
  }

  return out;
}
