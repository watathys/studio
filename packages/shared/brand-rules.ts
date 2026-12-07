import type { BrandBrief } from "./schemas/brand";

/** Same page, however it was typed: no fragment, no trailing slash, host in lower case. */
export function normalizeSourceUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = "";
    return `${u.protocol}//${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, "")}${u.search}`;
  } catch {
    return raw.trim();
  }
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The words or phrases from `avoid` that appear in `text`, whole words only and ignoring case
 * ("cure" is found in "a cure" but not in "secure"). Returns each once, as the founder wrote it.
 */
export function findAvoidedWords(text: string, avoid: readonly string[]): string[] {
  const found: string[] = [];
  for (const word of avoid) {
    const w = word.trim();
    if (!w) continue;
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(w).replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])`, "iu");
    if (re.test(text)) found.push(w);
  }
  return found;
}

/** Every page the brief's facts came from: the only links a brand script may cite. */
export function briefSourceUrls(brief: Pick<BrandBrief, "facts">): Set<string> {
  const urls = new Set<string>();
  for (const f of brief.facts) if (f.source) urls.add(normalizeSourceUrl(f.source));
  return urls;
}
