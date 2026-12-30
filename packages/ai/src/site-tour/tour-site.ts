import type { ModelClient } from "../clients/anthropic";
import { choosePagesToRead } from "./choose-pages";
import { isSamePage, readPagesFrom, type SitePages } from "./pages";
import { writePageNotes, type PageNote, type PageToNote, type SeenAs } from "./write-notes";

/** One walk: the public site, or the product behind its sign-in. */
export type Visit = { startUrl: string; loginId: string | null };

export type TourDeps = {
  /** Opens the pages in a browser (the start page and its first links when there are no paths) and returns what the reader wrote. */
  read(visit: Visit, paths: readonly string[]): Promise<string>;
  client?: ModelClient;
  log?(message: string, data?: Record<string, unknown>): void;
};

export type SiteTour = {
  notes: PageNote[];
  /** The visits that failed, and a signed-in one that saw nothing the public cannot see. */
  failed: SeenAs[];
  /** The login did not let us in: every page we got with it is one the public sees too. */
  isShutOut?: boolean;
};

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
const seenAs = (v: Visit): SeenAs => (v.loginId === null ? "public" : "app");

/** Two looks: the first shows what there is, the second opens what matters. When only the second fails, the first still counts. */
async function walk(name: string, visit: Visit, deps: TourDeps): Promise<SitePages> {
  const first = readPagesFrom(await deps.read(visit, []));
  try {
    const paths = await choosePagesToRead({ name, seen: first, isSignedIn: visit.loginId !== null }, { client: deps.client });
    if (!paths.length) return first;
    const second = readPagesFrom(await deps.read(visit, paths));
    return { ...first, pages: [...first.pages, ...second.pages.filter((p) => !first.pages.some((f) => f.path === p.path))] };
  } catch (e) {
    deps.log?.("the second look at the site failed, using the first", { startUrl: visit.startUrl, error: why(e) });
    return first;
  }
}

/**
 * Says of each page whether the public can see it. Being signed in does not make a page private: the front page is
 * often the same for everybody. So the pages are opened once more signed out. When that fails, all count as private.
 */
async function label(visit: Visit, { origin, pages }: SitePages, deps: TourDeps): Promise<PageToNote[]> {
  if (visit.loginId === null) return pages.map((p) => ({ ...p, origin, seenAs: "public" }));
  const open = await deps.read({ startUrl: `${origin}/`, loginId: null }, pages.map((p) => p.path)).then(
    (output) => readPagesFrom(output).pages,
    (e: unknown) => {
      deps.log?.("could not tell which pages are public, so all count as private", { startUrl: visit.startUrl, error: why(e) });
      return [];
    },
  );
  return pages.map((p) => ({ ...p, origin, seenAs: open.some((o) => isSamePage(p, o)) ? "public" : "app" }));
}

/** What the public sees and what a customer sees can be two pages on one address, such as a home page and the product. */
const keyOf = (p: PageToNote) => `${p.seenAs} ${new URL(p.path, p.origin).href.replace(/\/+$/, "")}`;

/**
 * Walks through a client's website, public pages and the ones behind the demo login, and writes notes on what each page
 * is for. One visit at a time; one that fails does not stop the other. A page seen on both is noted once.
 */
export async function tourSite(input: { name: string; visits: readonly Visit[] }, deps: TourDeps): Promise<SiteTour> {
  let tour: SiteTour = { notes: [], failed: [] };
  const seen = new Set<string>();
  for (const visit of input.visits) {
    const kind = seenAs(visit);
    try {
      const pages = (await label(visit, await walk(input.name, visit, deps), deps)).filter((p) => !seen.has(keyOf(p)));
      const notes = await writePageNotes({ name: input.name, pages }, { client: deps.client });
      for (const p of pages) seen.add(keyOf(p));
      const sawNothing = kind === "app" && !notes.some((n) => n.seenAs === "app");
      tour = { ...tour, notes: [...tour.notes, ...notes], ...(sawNothing ? { failed: [...tour.failed, kind], isShutOut: true } : {}) };
    } catch (e) {
      tour = { ...tour, failed: [...tour.failed, kind] };
      deps.log?.("a walk through the site failed", { startUrl: visit.startUrl, signedIn: visit.loginId !== null, error: why(e) });
    }
  }
  return tour;
}
