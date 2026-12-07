import type { Hook, ScriptLine } from "@lore/shared";
import { normalizeWords, splitWords, type NormalizeOptions } from "./normalize";

export type VoicePart = "body" | "hook_A" | "hook_B" | "hook_C" | "hook_D" | "hook_E";

/** One plain (approved) word and how many spoken words it became. Captions use `word`. */
export type TtsWord = { word: string; spokenCount: number; sentence: number };

export type TtsPart = {
  part: VoicePart;
  /** Paste-ready text for the TTS model, with audio tags. */
  text: string;
  /** The approved words in order. Mapping back from timings uses `spokenCount`. */
  words: TtsWord[];
  /** Every change from the approved wording, for the creator to check. */
  changes: string[];
};

export type TtsScript = { body: TtsPart; hooks: TtsPart[] };

export type FormatOptions = Pick<NormalizeOptions, "pronunciations">;

type W = { word: string; spoken: string[] };
type Sentence = W[];

export const MAX_ELLIPSES = 3;
export const MAX_SENTENCE_WORDS = 14;
/** Gaps between tagged sentences: one tag every 2-3 sentences, never two in a row. */
const TAG_GAPS = [3, 2, 3, 3, 2];
const MIDDLE_TAGS = ["matter-of-fact", "playful", "excited"];
const NOT_EMPHASISED = new Set(["about", "again", "because", "before", "being", "could", "every", "never", "other", "since", "still", "their", "there", "these", "they", "those", "through", "under", "until", "where", "which", "while", "would"]);

const stripPunct = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").toLowerCase();
const endsSentence = (token: string) => /[.!?\u2026]["')\u201d\u2019]*$/.test(token);
const capitalize = (t: string) => t.replace(/\p{L}/u, (c) => c.toUpperCase());

/** Splits a sentence longer than 14 words at "and / but / so", turning the comma into a full stop. */
export function splitLongSentence(s: Sentence, onSplit?: (before: string, after: string) => void): Sentence[] {
  if (s.length <= MAX_SENTENCE_WORDS) return [s];
  const candidates: { j: number; comma: boolean }[] = [];
  for (let j = 4; j <= s.length - 4; j++) {
    if (["and", "but", "so"].includes(stripPunct(s[j]!.word))) {
      const prev = s[j - 1]!.spoken.at(-1)!;
      candidates.push({ j, comma: /[,;:\u2014]$/.test(prev) });
    }
  }
  const usable = candidates.filter((c) => c.comma || s.length > 18);
  if (usable.length === 0) return [s];
  const mid = s.length / 2;
  const best = usable.sort((a, b) => Number(b.comma) - Number(a.comma) || Math.abs(a.j - mid) - Math.abs(b.j - mid))[0]!;

  const first = s.slice(0, best.j).map((w) => ({ ...w, spoken: [...w.spoken] }));
  const second = s.slice(best.j).map((w) => ({ ...w, spoken: [...w.spoken] }));
  const last = first.at(-1)!;
  const lastTok = last.spoken.at(-1)!;
  if (!endsSentence(lastTok)) last.spoken[last.spoken.length - 1] = `${lastTok.replace(/[,;:\u2014]+$/, "")}.`;
  second[0]!.spoken[0] = capitalize(second[0]!.spoken[0]!);
  onSplit?.(`${last.word} ${second[0]!.word}`, `${last.spoken.at(-1)} ${second[0]!.spoken[0]}`);
  return [...splitLongSentence(first, onSplit), ...splitLongSentence(second, onSplit)];
}

/** Keeps the first `MAX_ELLIPSES` ellipses in a script and turns the rest into em dashes. */
function capEllipses(sentences: Sentence[], onChange: (plain: string, spoken: string) => void) {
  let seen = 0;
  for (const s of sentences) {
    for (const w of s) {
      w.spoken = w.spoken.map((t) => {
        if (!/\.{3,}|\u2026/.test(t)) return t;
        if (++seen <= MAX_ELLIPSES) return t;
        const next = t.replace(/\.{3,}|\u2026/g, "\u2014");
        onChange(t, next);
        return next;
      });
    }
  }
}

const isQuestion = (s: Sentence) => /\?["')\u201d\u2019]*$/.test(s.at(-1)!.spoken.at(-1)!);

/**
 * Which sentences start a beat and get a voice tag: first sentence, then every
 * 2-3 sentences, the last one always (it flows into the hook, so it keeps energy up).
 */
export function placeTags(sentences: readonly Sentence[]): (string | undefined)[] {
  const n = sentences.length;
  const tagged = new Set<number>();
  for (let i = 0, g = 0; i < n; i += TAG_GAPS[g++ % TAG_GAPS.length]!) tagged.add(i);
  if (n > 0 && !tagged.has(n - 1)) {
    // The last sentence flows into the hook, so it gets a tag. Never two in a row:
    // that moves the previous tag, unless it is the first sentence (then only the first is tagged).
    if (!tagged.has(n - 2)) tagged.add(n - 1);
    else if (n - 2 > 0) {
      tagged.delete(n - 2);
      tagged.add(n - 1);
    }
  }

  let k = 0;
  let previous = "";
  return sentences.map((s, i) => {
    if (!tagged.has(i)) return undefined;
    let tag = isQuestion(s) ? "curious" : i === n - 1 ? "mischievously" : MIDDLE_TAGS[k++ % MIDDLE_TAGS.length]!;
    if (tag === previous) tag = MIDDLE_TAGS[k++ % MIDDLE_TAGS.length]!;
    previous = tag;
    return tag;
  });
}

/** Picks the one word to CAPITALISE in a beat: a plain, unchanged content word near the end of its last sentence. */
function pickEmphasis(s: Sentence): number {
  for (let j = s.length - 1; j >= 1; j--) {
    const w = s[j]!;
    const letters = stripPunct(w.word);
    const plain = w.spoken.length === 1 && w.spoken[0] === w.word;
    const properNoun = /^\p{Lu}/u.test(w.word);
    if (plain && !properNoun && /^\p{L}+$/u.test(letters) && letters.length >= 5 && !NOT_EMPHASISED.has(letters)) return j;
  }
  return -1;
}

function emphasize(w: W) {
  w.spoken = [w.spoken[0]!.replace(/\p{L}+/u, (m) => m.toUpperCase())];
}

const sentenceText = (s: Sentence) => s.flatMap((w) => w.spoken).join(" ");

function toPart(part: VoicePart, sentences: Sentence[], text: string, changes: Set<string>): TtsPart {
  return {
    part,
    text,
    words: sentences.flatMap((s, si) => s.map((w) => ({ word: w.word, spokenCount: w.spoken.length, sentence: si }))),
    changes: [...changes],
  };
}

/** Normalises one line into sentences (numbers to words, respellings, long-sentence splits). */
function linesToSentences(texts: readonly string[], opts: FormatOptions, changes: Set<string>): Sentence[] {
  const note = (plain: string, spoken: string) => changes.add(`${plain} -> ${spoken}`);
  return texts.flatMap((text) => {
    const plain = splitWords(text);
    const spoken = normalizeWords(plain, { pronunciations: opts.pronunciations, onChange: note });
    const sentence: Sentence = plain.map((word, i) => ({ word, spoken: spoken[i]! }));
    const first = sentence[0];
    if (first) first.spoken[0] = capitalize(first.spoken[0]!); // "140 yen." -> "One hundred forty yen."
    return splitLongSentence(sentence, (a, b) => changes.add(`split: "${a}" -> "${b}"`));
  });
}

function formatBody(lines: readonly string[], opts: FormatOptions): TtsPart {
  const changes = new Set<string>();
  const sentences = linesToSentences(lines, opts, changes);
  capEllipses(sentences, (plain, spoken) => changes.add(`${plain} -> ${spoken} (max ${MAX_ELLIPSES} ellipses)`));

  const tags = placeTags(sentences);
  const beats: { tag: string; sentences: Sentence[] }[] = [];
  sentences.forEach((s, i) => {
    const tag = tags[i];
    if (tag || beats.length === 0) beats.push({ tag: tag ?? "matter-of-fact", sentences: [s] });
    else beats.at(-1)!.sentences.push(s);
  });

  for (const beat of beats) {
    if (beat.sentences.length < 2) continue;
    const last = beat.sentences.at(-1)!;
    const j = pickEmphasis(last);
    if (j >= 0) {
      changes.add(`caps: ${last[j]!.word} -> ${last[j]!.word.toUpperCase()}`);
      emphasize(last[j]!);
    }
  }

  const text = beats.map((b) => `[${b.tag}] ${b.sentences.map(sentenceText).join(" ")}`).join("\n\n");
  return toPart("body", sentences, text, changes);
}

function formatHook(hook: Hook, opts: FormatOptions): TtsPart {
  const changes = new Set<string>();
  const [only] = linesToSentences([hook.spoken], opts, changes);
  const all = only ?? [];
  // A hook may hold two short sentences; split at the full stops so leveling and captions know them.
  const sentences: Sentence[] = [[]];
  for (const w of all) {
    sentences.at(-1)!.push(w);
    if (endsSentence(w.spoken.at(-1)!)) sentences.push([]);
  }
  if (sentences.at(-1)!.length === 0) sentences.pop();

  const tag = sentences[0] && isQuestion(sentences[0]) ? "curious" : "matter-of-fact";
  const text = `[${tag}] ${sentences.map(sentenceText).join(" ")}`;
  return toPart(`hook_${hook.letter}` as VoicePart, sentences, text, changes);
}

/**
 * Turns the approved script and hooks into paste-ready TTS text: voice-quality
 * audio tags (one every 2-3 sentences, never two in a row), numbers / years /
 * money in words, hard names respelled, long sentences split, at most 3
 * ellipses, at most one CAPS word per beat.
 *
 * Captions never see any of this: every part keeps the plain approved words,
 * each with the number of spoken words it became, so timings map straight back.
 */
export function formatForTTS(
  script: readonly Pick<ScriptLine, "line">[],
  hooks: readonly Hook[],
  opts: FormatOptions = {},
): TtsScript {
  return {
    body: formatBody(script.map((l) => l.line), opts),
    hooks: [...hooks].sort((a, b) => a.letter.localeCompare(b.letter)).map((h) => formatHook(h, opts)),
  };
}
