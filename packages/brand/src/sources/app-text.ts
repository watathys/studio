import type { SourceDoc } from "@lore/shared";
import { fetchPublicPage, type PublicFetchOptions } from "../net/public-fetch";
import { htmlToText } from "../text/html";

/**
 * Reading a site that builds its pages in the browser (a single-page app made with React, Vite, Lovable, Bolt...).
 * Its HTML is an empty shell, but every word a visitor reads is in its JavaScript, which the browser downloads from
 * the same public host. We read those files the same safe way we read pages, and keep only the text written for
 * people: what the components show, and props such as titles and placeholders. No code is run.
 */

/** The most text kept from a site's scripts. */
export const MAX_APP_CHARS = 20_000;
/** The most script files read for one site. */
export const MAX_SCRIPTS = 8;
/** Bundles are bigger than pages: a whole app's components and libraries can be a few megabytes. */
const MAX_SCRIPT_BYTES = 4_000_000;
const SCRIPT_TYPES = /^(text\/|application\/(x-)?(javascript|ecmascript))/i;

/** Props that hold words for people, in compiled components and in the data arrays that feed them. */
const TEXT_KEYS = [
  "title", "subtitle", "heading", "headline", "tagline", "description", "desc", "text", "body", "label", "placeholder",
  "alt", "aria-label", "caption", "question", "answer", "quote", "cta", "summary",
];
const STRING = String.raw`"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'`;
const KEYED = new RegExp(String.raw`(?:\b(?:children|${TEXT_KEYS.join("|")})|"(?:${TEXT_KEYS.join("|")})")\s*:\s*(?:${STRING})`, "g");
const TEMPLATE_HTML = /`([^`]*<\/[a-z][a-z0-9]*>[^`]*)`/gi;
/** Chunk names that are probably screens, read before ones that are probably libraries. */
const SCREEN_HINT = /app|home|landing|index|page|main|pricing|about|route|feature/i;

const SIMPLE_ESCAPES: Record<string, string> = { n: " ", r: " ", t: " ", b: "", f: "", v: "", "0": "" };

/** Undoes JavaScript string escapes (\" \n ’ \u{1F3A7} \xA0). */
function unescapeJs(raw: string): string {
  return raw.replace(/\\(u\{[0-9a-f]+\}|u[0-9a-f]{4}|x[0-9a-f]{2}|[\s\S])/gi, (_, e: string) => {
    if (/^u\{/i.test(e) || /^[ux][0-9a-f]/i.test(e)) {
      const code = parseInt(e.replace(/^[ux]\{?|\}$/gi, ""), 16);
      return code <= 0x10ffff ? String.fromCodePoint(code) : "";
    }
    return SIMPLE_ESCAPES[e] ?? e;
  });
}

/** A run of words a person would read, not code, an address or a list of CSS classes. */
function isProse(text: string): boolean {
  if (text.length < 8 || text.length > 600) return false;
  if (/[{}<>=;\\|`$]|=>|https?:\/\/|www\.|\.(m?js|css|png|jpe?g|svg|json)\b|%[sd]\b/i.test(text)) return false;
  const words = text.split(" ").filter((w) => /\p{L}/u.test(w));
  if (words.length < 3 || !words.some((w) => w.replace(/[^\p{L}]/gu, "").length >= 3)) return false;
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (letters / text.length < 0.6) return false;
  const classLike = !/[\p{Lu}.,!?'"’]/u.test(text) && words.filter((w) => /[-:]/.test(w)).length * 2 >= words.length;
  return !classLike;
}

/** The strings at the top level of a `children: [...]` array: the text around values in a sentence. */
function arrayStrings(js: string, start: number): { at: number; raw: string }[] {
  const out: { at: number; raw: string }[] = [];
  let depth = 0;
  for (let i = start; i < js.length && i < start + 5000; i++) {
    const c = js[i]!;
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < js.length && js[j] !== c) j += js[j] === "\\" ? 2 : 1;
      if (depth === 0 && c !== "`") out.push({ at: i, raw: js.slice(i + 1, j) });
      i = j;
    } else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) {
      if (depth === 0) break;
      depth--;
    }
  }
  return out;
}

/** The words written for people in one script: component text, text props and HTML in template strings, each once, in order. */
export function textFromScript(js: string): string[] {
  const found: { at: number; text: string }[] = [];
  const add = (at: number, text: string) => {
    const clean = text.replace(/\s+/g, " ").trim();
    if (isProse(clean)) found.push({ at, text: clean });
  };
  for (const m of js.matchAll(KEYED)) add(m.index, unescapeJs(m[1] ?? m[2] ?? ""));
  for (const m of js.matchAll(/\bchildren\s*:\s*\[/g)) {
    for (const s of arrayStrings(js, m.index + m[0].length)) add(s.at, unescapeJs(s.raw));
  }
  for (const m of js.matchAll(TEMPLATE_HTML)) {
    for (const line of htmlToText(m[1]!.replace(/\$\{[^}]*\}/g, " ")).split("\n")) add(m.index, line);
  }
  return [...new Set(found.sort((a, b) => a.at - b.at).map((f) => f.text))];
}

function sameHost(raw: string, base: URL): URL | null {
  try {
    const u = new URL(raw, base);
    if (u.host !== base.host || (u.protocol !== "http:" && u.protocol !== "https:")) return null;
    u.hash = "";
    return u;
  } catch {
    return null;
  }
}

const unique = (urls: (URL | null)[]): URL[] => [...new Map(urls.filter((u): u is URL => u !== null).map((u) => [u.toString(), u])).values()];

/** The site's own scripts on a page: module scripts first (the app), then preloaded modules, then the rest. */
export function scriptUrls(html: string, base: URL): URL[] {
  const modules: (URL | null)[] = [];
  const preloads: (URL | null)[] = [];
  const classic: (URL | null)[] = [];
  for (const tag of html.match(/<script\b[^>]*>/gi) ?? []) {
    const src = tag.match(/\ssrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    if (!src) continue;
    (/\stype\s*=\s*["']?module/i.test(tag) ? modules : classic).push(sameHost(src[1] ?? src[2]!, base));
  }
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const href = tag.match(/\shref\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    if (href && /\srel\s*=\s*["']?modulepreload/i.test(tag)) preloads.push(sameHost(href[1] ?? href[2]!, base));
  }
  return unique([...modules, ...preloads, ...classic]);
}

/** The other scripts a script loads (lazy chunks, imports), on the same host. */
export function chunkUrls(js: string, from: URL): URL[] {
  const urls: (URL | null)[] = [];
  for (const m of js.matchAll(/["'`]((?:\.{1,2}\/|\/(?!\/))[\w./-]+\.m?js)["'`]/g)) urls.push(sameHost(m[1]!, from));
  // Vite lists preloaded chunks relative to the site root.
  for (const m of js.matchAll(/["'`](assets\/[\w.-]+\.m?js)["'`]/g)) urls.push(sameHost(`/${m[1]!}`, from));
  for (const m of js.matchAll(/["'`](https?:\/\/[^"'`\s]+\.m?js)["'`]/g)) urls.push(sameHost(m[1]!, from));
  return unique(urls).filter((u) => u.toString() !== from.toString());
}

const screensFirst = (urls: URL[]) => [...urls].sort((a, b) => Number(!SCREEN_HINT.test(a.pathname)) - Number(!SCREEN_HINT.test(b.pathname)));

/**
 * The words in a site's scripts, as one document, or null when they hold none. Reads at most MAX_SCRIPTS files of the
 * site's own host; a file it cannot read is skipped.
 */
export async function readAppText(home: URL, html: string, options: PublicFetchOptions = {}): Promise<SourceDoc | null> {
  const queue = scriptUrls(html, home);
  const seen = new Set(queue.map(String));
  const lines = new Set<string>();
  let chars = 0;
  let first: string | null = null;

  for (let read = 0; queue.length > 0 && read < MAX_SCRIPTS && chars < MAX_APP_CHARS; read++) {
    const url = queue.shift()!;
    let js: string;
    try {
      const file = await fetchPublicPage(url.toString(), { ...options, maxBytes: MAX_SCRIPT_BYTES, contentTypes: SCRIPT_TYPES });
      if (new URL(file.url).host !== home.host) continue;
      js = file.body;
    } catch {
      continue; // one missing chunk should not cost us the rest
    }
    first ??= url.toString();
    for (const line of textFromScript(js)) {
      if (lines.has(line)) continue;
      lines.add(line);
      chars += line.length + 1;
    }
    for (const next of screensFirst(chunkUrls(js, url))) {
      if (seen.has(next.toString())) continue;
      seen.add(next.toString());
      queue.push(next);
    }
  }

  if (!first || lines.size === 0) return null;
  const text = [...lines].join("\n").slice(0, MAX_APP_CHARS);
  return { kind: "page", url: first, title: "Words in the site's app", chars: text.length, text };
}
