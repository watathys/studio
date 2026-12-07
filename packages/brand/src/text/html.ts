const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "-", mdash: "-",
  lsquo: "'", rsquo: "'", ldquo: '"', rdquo: '"', hellip: "...", copy: "(c)", middot: "-", bull: "-",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1]!.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

const BLOCKS = /<\/?(?:p|div|section|article|header|footer|main|li|ul|ol|h[1-6]|br|tr|table|blockquote|pre|hr|details|summary|dd|dt|dl|figure|figcaption|form)\b[^>]*>/gi;

/** The text of a page: what a person would read, with headings and paragraphs on their own lines. */
export function htmlToText(html: string): string {
  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|iframe|head|nav)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(BLOCKS, "\n")
    .replace(/<[^>]*>/g, " ");
  return decodeEntities(body)
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

export function pageTitle(html: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title\s*>/i);
  return m ? decodeEntities(m[1]!).replace(/\s+/g, " ").trim().slice(0, 200) : "";
}

/** `<meta name="description">` and Open Graph description: what the page says about itself. */
export function metaDescription(html: string): string {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/(?:name|property)\s*=\s*["'](?:description|og:description)["']/i.test(tag)) continue;
    const c = tag.match(/content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i);
    const text = c ? (c[1] ?? c[2] ?? "") : "";
    if (text.trim()) return decodeEntities(text).replace(/\s+/g, " ").trim();
  }
  return "";
}

/** Absolute links on the page that stay on the same host. */
export function sameHostLinks(html: string, base: URL): URL[] {
  const out = new Map<string, URL>();
  for (const m of html.matchAll(/<a\b[^>]*?\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const href = (m[1] ?? m[2] ?? "").trim();
    if (!href || href.startsWith("#") || /^(mailto|tel|javascript):/i.test(href)) continue;
    try {
      const u = new URL(decodeEntities(href), base);
      if (u.host !== base.host || (u.protocol !== "http:" && u.protocol !== "https:")) continue;
      u.hash = "";
      u.search = "";
      out.set(u.toString(), u);
    } catch {
      // not a link we can use
    }
  }
  return [...out.values()];
}
