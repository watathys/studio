import type { ScriptLine } from "./schemas/db/project";

/** A script as one block of text: one spoken sentence per line. */
export function scriptToText(lines: readonly ScriptLine[]): string {
  return lines.map((l) => l.line).join("\n");
}

/**
 * Reads a script back from one block of text. A line keeps its source link when its words did not change, so an
 * untouched researched line is still backed after the founder edits others. Blank lines are dropped.
 */
export function scriptFromText(text: string, original: readonly ScriptLine[]): ScriptLine[] {
  const sourceOf = new Map(original.flatMap((l) => (l.source_url ? [[l.line.trim(), l.source_url] as const] : [])));
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const source_url = sourceOf.get(line);
      return source_url ? { line, source_url } : { line };
    });
}

/** Puts other words in the place of one line. The rest of the text stays exactly as it is. */
export function swapLine(text: string, from: string, to: string): string {
  return text
    .split(/\r?\n/)
    .map((l) => (l.trim() === from.trim() ? to : l))
    .join("\n");
}
