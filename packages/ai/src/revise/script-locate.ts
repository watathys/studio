import { hookPart, type ShotList } from "@lore/shared";
import { splitWords } from "../voice/normalize";
import { partWords, partOffset, shotOf } from "./context";
import type { ReviseNote, ReviseProject } from "./types";

/** A spoken line a note is about: a body line, or a whole hook. */
export type ScriptTarget = { kind: "line"; index: number } | { kind: "hook"; letter: "A" | "B" | "C" | "D" | "E" };

export const targetKey = (t: ScriptTarget) => (t.kind === "line" ? `line:${t.index + 1}` : `hook:${t.letter}`);

/** First and last word index (into the body's words) of each approved line. */
export function lineSpans(lines: { line: string }[]): { first: number; last: number }[] {
  let n = 0;
  return lines.map((l) => {
    const count = splitWords(l.line).length;
    const span = { first: n, last: n + count - 1 };
    n += count;
    return span;
  });
}

/**
 * The line being said where a note's pin is: in a hook, the hook; in the body, the line whose words cover the
 * moment (the last word that has started). Returns a reason when the words in the video do not match the approved
 * script (it was edited after the voice was made).
 */
export function locateTarget(project: ReviseProject, list: ShotList, note: ReviseNote): { target: ScriptTarget } | { reason: string } {
  const shot = shotOf(list, note.shotId);
  if (!shot) return { reason: `Shot ${note.shotId} is not in this version.` };
  if (shot.part !== "body") {
    const letter = shot.part.slice(5) as "A" | "B" | "C" | "D" | "E";
    return project.hooks.some((h) => h.letter === letter) ? { target: { kind: "hook", letter } } : { reason: `Hook ${letter} has no approved wording to change.` };
  }

  if (project.script.length === 0) return { reason: "The approved script is not available, so the words cannot be changed." };
  const words = partWords(list, "body");
  const spans = lineSpans(project.script);
  if (words.length !== (spans.at(-1)?.last ?? -1) + 1) return { reason: "The words in the video no longer match the approved script, so that line cannot be found." };

  const t = Math.max(0, (note.frame - partOffset(list, "body", note.hook)) / list.fps);
  let at = 0;
  words.forEach((w, i) => {
    if (w.s <= t + 1e-3) at = i;
  });
  const index = spans.findIndex((s) => at >= s.first && at <= s.last);
  return index < 0 ? { reason: "Could not find which line is spoken there." } : { target: { kind: "line", index } };
}

export const hookPartOf = (letter: "A" | "B" | "C" | "D" | "E") => hookPart(letter);
