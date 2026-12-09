import { htmlToText, metaDescription, pageTitle, sameHostLinks } from "../text/html";
import { fetchPublicPage, SourceError, type PublicFetchOptions } from "../net/public-fetch";
import { readAppText } from "./app-text";
import type { SourceDoc } from "@lore/shared";

export const MAX_PAGES = 6;
export const MAX_PAGE_CHARS = 12_000;
/** Less readable text than this, over the whole site, means the pages are built in the browser (or are empty). */
export const MIN_SITE_CHARS = 300;

/** Pages most sites have that say who they are, what they do and what it costs. */
const WELL_KNOWN = ["/pricing", "/about", "/docs", "/faq"] as const;
/** Links on the home page worth following. Earlier in the list is read first. */
const WORTH_FOLLOWING = [/pric|plans?\b/i, /about|story|mission/i, /how-?it-?works|features?|product/i, /docs?\b|guide|faq|help/i];

export type WebsiteRead = { docs: SourceDoc[]; skipped: string[] };

const isPricing = (u: URL) => /pric|plans?\b/i.test(u.pathname);

/** Which pages after the home page to read: the well-known ones the site really links to, then the links worth following. */
export function choosePages(home: URL, links: readonly URL[], limit = MAX_PAGES - 1): URL[] {
  const picked = new Map<string, URL>();
  const add = (u: URL) => {
    const key = u.origin + u.pathname.replace(/\/+$/, "");
    if (key === home.origin + home.pathname.replace(/\/+$/, "") || key === home.origin) return;
    if (!picked.has(key)) picked.set(key, u);
  };
  // Most sites keep these at the root. A link on the page wins over a guess.
  for (const path of WELL_KNOWN) {
    const linked = links.find((l) => l.pathname.replace(/\/+$/, "") === path);
    add(linked ?? new URL(path, home.origin));
  }
  for (const re of WORTH_FOLLOWING) {
    for (const l of links) if (re.test(l.pathname) && l.pathname.split("/").filter(Boolean).length <= 2) add(l);
  }
  return [...picked.values()].slice(0, limit);
}

/**
 * Reads a founder's website: the home page and up to five more (pricing, about, docs, FAQ, anything the home page
 * links that sounds like one). A site that builds its pages in the browser is read from its own scripts instead (see
 * app-text). Only the public files of that one host, nothing private, nothing behind a login.
 */
export async function readWebsite(rawUrl: string, options: PublicFetchOptions = {}): Promise<WebsiteRead> {
  const home = await fetchPublicPage(rawUrl, options);
  const homeUrl = new URL(home.url);
  const docs: SourceDoc[] = [toDoc(home.url, home.body, "page")];
  const skipped: string[] = [];

  for (const url of choosePages(homeUrl, sameHostLinks(home.body, homeUrl))) {
    try {
      const page = await fetchPublicPage(url.toString(), options);
      // A redirect off the site (to a login page on another host, say) is not this site's page.
      if (new URL(page.url).host !== homeUrl.host) {
        skipped.push(url.toString());
        continue;
      }
      if (docs.some((d) => d.url === page.url)) continue;
      const doc = toDoc(page.url, page.body, isPricing(url) ? "pricing" : "page");
      // A site that answers every path with the same page (a single-page app) has one page, not five.
      if (doc.text.length >= 80 && !docs.some((d) => d.text === doc.text)) docs.push(doc);
      else skipped.push(url.toString());
    } catch {
      skipped.push(url.toString()); // a page that is not there is normal; the home page is the one that matters
    }
  }

  const siteChars = () => docs.reduce((n, d) => n + d.text.length, 0);
  // Too few words in the HTML: the site builds its pages in the browser. Its words are in its own scripts.
  if (siteChars() < MIN_SITE_CHARS) {
    const app = await readAppText(homeUrl, home.body, options);
    if (app) docs.push(app);
  }
  if (siteChars() < MIN_SITE_CHARS) {
    throw new SourceError(
      "We can only read a few words on that site, even in the code it sends to the browser. Connect the GitHub repository instead, or use a page that shows its text.",
    );
  }
  return { docs, skipped };
}

function toDoc(url: string, html: string, kind: SourceDoc["kind"]): SourceDoc {
  const isHtml = /<\/?(html|body|div|p|h1|a)\b/i.test(html);
  const description = isHtml ? metaDescription(html) : "";
  const body = isHtml ? htmlToText(html) : html;
  const text = [description, body].filter(Boolean).join("\n").slice(0, MAX_PAGE_CHARS);
  return { kind, url, title: (isHtml ? pageTitle(html) : "") || new URL(url).pathname, chars: text.length, text };
}
