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

/** Every page the brief's facts came from: the only links a brand script may cite. */
export function briefSourceUrls(brief: Pick<BrandBrief, "facts">): Set<string> {
  const urls = new Set<string>();
  for (const f of brief.facts) if (f.source) urls.add(normalizeSourceUrl(f.source));
  return urls;
}
