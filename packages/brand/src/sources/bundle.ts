import { MAX_SOURCE_CHARS, type BriefSource, type SourceDoc } from "@lore/shared";

/** How much each kind of source matters when there is not room for all of them. */
const PRIORITY: Record<SourceDoc["kind"], number> = { readme: 0, meta: 1, pricing: 2, app: 3, page: 4, doc: 5, manifest: 6 };

/** Room for each text when they share a budget: short ones take what they need, and the long ones share what that leaves. */
function shares(lengths: readonly number[], budget: number): number[] {
  const shortFirst = lengths.map((n, i) => ({ n, i })).sort((a, b) => a.n - b.n);
  const out = new Map<number, number>();
  shortFirst.reduce((left, { n, i }, done) => {
    const share = Math.min(n, Math.floor(left / (shortFirst.length - done)));
    out.set(i, share);
    return left - share;
  }, budget);
  return lengths.map((_, i) => out.get(i) ?? 0);
}

/**
 * Keeps the sources the brief will be written from within the budget: the most useful first, each cut to its share,
 * so neither one long README nor many short notes can crowd out the rest.
 * Returns the documents (with text) and the record of what was used (without text) that is stored with the brief.
 */
export function fitSources(docs: readonly SourceDoc[], budget = MAX_SOURCE_CHARS): { docs: SourceDoc[]; used: BriefSource[] } {
  const ordered = [...docs].filter((d) => d.text.trim()).sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind]);
  const room = shares(ordered.map((d) => d.text.length), budget);
  const kept = ordered.map((d, i): SourceDoc => {
    const text = d.text.slice(0, room[i]);
    return { ...d, text, chars: text.length };
  });
  return {
    docs: kept,
    used: kept.map(({ kind, url, title, chars }) => ({ kind, url, title: title.slice(0, 200), chars })),
  };
}
