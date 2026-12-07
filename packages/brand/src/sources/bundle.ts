import { MAX_SOURCE_CHARS, type BriefSource, type SourceDoc } from "@lore/shared";

/** How much each kind of source matters when there is not room for all of them. */
const PRIORITY: Record<SourceDoc["kind"], number> = { readme: 0, meta: 1, pricing: 2, page: 3, doc: 4, manifest: 5 };

/**
 * Keeps the sources the brief will be written from within the budget: the most useful first, each cut to its share.
 * Returns the documents (with text) and the record of what was used (without text) that is stored with the brief.
 */
export function fitSources(docs: readonly SourceDoc[], budget = MAX_SOURCE_CHARS): { docs: SourceDoc[]; used: BriefSource[] } {
  const ordered = [...docs].filter((d) => d.text.trim()).sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind]);
  const kept: SourceDoc[] = [];
  let left = budget;
  for (const [i, d] of ordered.entries()) {
    if (left <= 0) break;
    // Each document may take at most an even share of what is left, so one long README cannot crowd out the rest.
    const share = Math.max(Math.floor(left / (ordered.length - i)), 1500);
    const text = d.text.slice(0, Math.min(share, left));
    kept.push({ ...d, text, chars: text.length });
    left -= text.length;
  }
  return {
    docs: kept,
    used: kept.map(({ kind, url, title, chars }) => ({ kind, url, title: title.slice(0, 200), chars })),
  };
}
