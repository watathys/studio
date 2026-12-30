import type { FetchLike } from "../clients/elevenlabs";
import { fetchStudies, studyIdFromUrl } from "../clients/europepmc";
import { normalizeUrl } from "../generate-json";
import { findQuote, words } from "./quotes";

/** Something a script links to, as it really reads. */
export type Source = {
  /** "S1", "S2": how the judge names it. */
  id: string;
  /** The link the team gave. */
  url: string;
  /** Where that link really led, which decides whether to trust it. */
  address: string;
  /** A study is read as its abstract, from PubMed's own record. Anything else is read as a page. */
  kind: "study" | "page";
  title: string;
  year: string | null;
  /** Empty when it could not be opened. */
  text: string;
  retracted: boolean;
  /** Why it could not be opened. */
  error: string | null;
};
export type Sources = ReadonlyMap<string, Source>;

/** Reads the text of a public web page; `url` is where it ended up after redirects. The caller brings it, with its own protection against private addresses. */
export type ReadPage = (url: string) => Promise<{ url: string; title: string; text: string }>;
export type OpenOptions = { readPage?: ReadPage; fetchImpl?: FetchLike };

/** Opens each page once. A page that failed is tried again, but one that opened is not lost because the site is slow the second time. */
export function rememberPages(readPage: ReadPage): ReadPage {
  const pages = new Map<string, ReturnType<ReadPage>>();
  return (url) => {
    const key = normalizeUrl(url);
    const known = pages.get(key);
    if (known) return known;
    const opening = readPage(url);
    pages.set(key, opening);
    opening.catch(() => pages.delete(key));
    return opening;
  };
}

/** The same source linked in two ways is one source. */
export function sourceKey(url: string): string {
  const study = studyIdFromUrl(url);
  return study ? `pubmed:${study}` : normalizeUrl(url);
}

const isWebAddress = (url: string): boolean => /^https?:\/\/[^\s/]+\.[^\s/]+/i.test(url);

async function openPage(url: string, readPage?: ReadPage): Promise<Omit<Source, "id">> {
  const page = { url, address: url, kind: "page" as const, title: "", year: null, text: "", retracted: false };
  if (!isWebAddress(url)) return { ...page, error: "it is not a web address" };
  if (!readPage) return { ...page, error: "only PubMed links can be opened here" };
  try {
    const { url: address, title, text } = await readPage(url);
    // Publishers put it in the title when they take a paper back.
    return { ...page, address, title, text, retracted: /\bretract(ed|ion)\b/i.test(title), error: text.trim() ? null : "the page has no text" };
  } catch (e: unknown) {
    return { ...page, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Opens every link once. A page that will not open is kept with the reason; a failed PubMed lookup throws. */
export async function openSources(urls: readonly string[], { readPage, fetchImpl }: OpenOptions = {}): Promise<Sources> {
  const links = [...new Map(urls.map((url) => [sourceKey(url), url])).entries()];
  const studies = await fetchStudies(links.map(([, url]) => studyIdFromUrl(url)).filter((id) => id !== null), { fetchImpl });
  const opened = await Promise.all(
    links.map(async ([key, url], i): Promise<[string, Source]> => {
      const id = `S${i + 1}`;
      const number = studyIdFromUrl(url);
      if (number === null) return [key, { id, ...(await openPage(url, readPage)) }];
      const study = studies.get(number);
      const base = { id, url, address: `https://pubmed.ncbi.nlm.nih.gov/${number}/`, kind: "study" as const };
      return study
        ? [key, { ...base, title: study.title, year: study.year, text: study.abstract, retracted: study.retracted, error: study.abstract ? null : "it has no text to check against" }]
        : [key, { ...base, title: "", year: null, text: "", retracted: false, error: "there is no study there" }];
    }),
  );
  return new Map(opened);
}

const GAP = "\n[…]\n";

/** Where a window of this size should start to have the span in its middle. */
const centered = (span: { start: number; end: number }, size: number, length: number): number =>
  Math.max(0, Math.min(Math.round((span.start + span.end - size) / 2), length - size));

/** Where the text says most about a subject: the window that has the most of its words. */
function mostAbout(text: string, about: string, size: number): number {
  const wanted = new Set(words(about).filter((w) => w.length > 3));
  const starts = Array.from({ length: Math.ceil(text.length / (size / 2)) }, (_, i) => Math.floor((i * size) / 2));
  const score = (at: number) => new Set(words(text.slice(at, at + size)).filter((w) => wanted.has(w))).size;
  return starts.reduce((best, at) => (score(at) > score(best) ? at : best), 0);
}

/**
 * The parts of a text worth showing, at most `maxChars` in all: what surrounds each quote, because the next sentence can
 * take it back. Without a quote that is found, the part that says most about the subject, or else the start.
 */
export function excerpt(text: string, quotes: readonly string[], maxChars: number, about = ""): string {
  if (text.length <= maxChars) return text;
  const spans = quotes.map((q) => findQuote(q, text)).filter((s) => s !== null).sort((a, b) => a.start - b.start);
  if (spans.length === 0) {
    const at = about ? mostAbout(text, about, maxChars) : 0;
    return text.slice(at, at + maxChars);
  }
  const size = Math.floor(maxChars / spans.length) - GAP.length;
  const windows = spans.reduce<{ from: number; to: number }[]>((out, span) => {
    const from = centered(span, size, text.length);
    const last = out.at(-1);
    return last && from <= last.to ? [...out.slice(0, -1), { from: last.from, to: Math.max(last.to, from + size) }] : [...out, { from, to: from + size }];
  }, []);
  return windows.map((w) => text.slice(w.from, w.to)).join(GAP);
}
