import type { SiteTour } from "@lore/ai";
import { EMPTY_READING_NOTE, normalizeSourceUrl, type AudienceQuote, type Brand, type BrandBrief, type BriefSource, type ReadingNote, type SourceDoc, type TourNote } from "@lore/shared";
import type { BrandAi } from "./ai";
import { fitSources } from "../sources/bundle";
import { SourceError } from "../net/public-fetch";
import { installationToken, parseRepo, readRepoReport, type GithubApp, type GithubFetch } from "../sources/github";
import { readWebsite } from "../sources/website";

/** What writing a brief reads and writes. */
export interface BriefStore {
  loadBrand(brandId: string): Promise<Brand>;
  /** GitHub's number for one of our installation rows. Null if the row is gone (the founder removed the app). */
  githubInstallationNumber(installationId: string): Promise<number | null>;
  /** What the founder corrected, from the newest version of the brief. */
  latestCorrections(brandId: string): Promise<string[]>;
  /** Saves a new draft as the next version. Returns its id and number. */
  saveDraftBrief(brandId: string, body: BrandBrief, sources: BriefSource[], note: ReadingNote): Promise<{ id: string; version: number }>;
}

/** Null when there is no site to walk through. `problem` is for the founder. */
export type WalkedSite = (SiteTour & { problem: string | null }) | null;

export type BriefDeps = {
  store: BriefStore;
  ai: BrandAi;
  /** The GitHub App's identity; without it only websites can be read. */
  github?: GithubApp;
  fetchGithub?: GithubFetch;
  /** Walks through the live site in a real browser, signed in when the client gave a demo login. */
  tour?: (brand: Brand, siteUrl: string | null) => Promise<WalkedSite>;
  log?: (message: string, data?: Record<string, unknown>) => void;
  /** Replaces the reading of sources (tests). */
  readSources?: (brand: Brand, installation: number | null) => Promise<SourceDoc[]>;
};

type Read = { docs: SourceDoc[]; note: ReadingNote; /** The live site, if we know where it is. */ siteUrl: string | null };

async function readFromSource(deps: BriefDeps, brand: Brand, installation: number | null): Promise<Read> {
  if (brand.source_kind === "website") return { docs: (await readWebsite(brand.source_url)).docs, note: EMPTY_READING_NOTE, siteUrl: brand.source_url };
  if (!brand.github_repo || !installation) throw new SourceError("This brand's GitHub connection is gone. Connect the repository again.");
  if (!deps.github) throw new SourceError("GitHub is not set up on this server (the GitHub App's settings are missing).");
  const token = await installationToken(deps.github, installation, deps.fetchGithub);
  const report = await readRepoReport(token, parseRepo(brand.github_repo), deps.fetchGithub);
  return {
    docs: report.docs,
    siteUrl: report.homepage,
    note: { ...EMPTY_READING_NOTE, skipped_sensitive: report.skippedSensitive.slice(0, 200), redactions: report.redactions, skipped_template_readme: report.skippedTemplateReadme },
  };
}

/** Less than this on a page and the plain reader saw only a shell: what the browser saw is worth having too. */
const READ_WELL_CHARS = 500;
const why = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The walk's notes as sources. A public page we already have in full is not said twice. */
function tourDocs(tour: SiteTour, have: readonly SourceDoc[]): SourceDoc[] {
  const read = new Set(have.filter((d) => d.text.length >= READ_WELL_CHARS).map((d) => normalizeSourceUrl(d.url)));
  // A product can live on the same address as its home page. A fact must still say which of the two it came from.
  const open = new Set([...have.map((d) => d.url), ...tour.notes.filter((n) => n.seenAs === "public").map((n) => n.url)].map(normalizeSourceUrl));
  const urlOf = (n: SiteTour["notes"][number]) => (n.seenAs === "app" && open.has(normalizeSourceUrl(n.url)) ? new URL("?signed-in", n.url).href : n.url);
  return tour.notes
    .filter((n) => n.seenAs === "app" || !read.has(normalizeSourceUrl(n.url)))
    .map((n) => ({ kind: n.seenAs === "app" ? "app" : "page", url: urlOf(n), title: n.title.slice(0, 200), chars: n.text.length, text: n.text }));
}

const COULD_NOT_WALK = "We could not walk through your live site this time, so this brief is written without it.";

/** Walks through the site. It only makes the brief better, so whatever goes wrong becomes a note beside the brief. */
async function walkSite(deps: BriefDeps, brand: Brand, siteUrl: string | null): Promise<{ tour: SiteTour; note: TourNote | null }> {
  const nothing: SiteTour = { notes: [], failed: [] };
  if (!deps.tour) return { tour: nothing, note: null };
  try {
    const walked = await deps.tour(brand, siteUrl);
    if (!walked) return { tour: nothing, note: null };
    const count = (seenAs: "app" | "public") => walked.notes.filter((n) => n.seenAs === seenAs).length;
    return { tour: walked, note: { public_pages: count("public"), signed_in_pages: count("app"), problem: walked.problem } };
  } catch (e) {
    deps.log?.("the site could not be walked through", { brandId: brand.id, error: why(e) });
    return { tour: nothing, note: { public_pages: 0, signed_in_pages: 0, problem: COULD_NOT_WALK } };
  }
}

/** Everything there is to write from: what the plain reader got, and what a browser saw. Either may fail, not both. */
async function gather(deps: BriefDeps, brand: Brand, installation: number | null): Promise<{ docs: SourceDoc[]; note: ReadingNote }> {
  const read: Read | SourceError = await (deps.readSources
    ? deps.readSources(brand, installation).then((docs) => ({ docs, note: EMPTY_READING_NOTE, siteUrl: null }))
    : readFromSource(deps, brand, installation)
  ).catch((e: unknown) => {
    // A site that shows nothing to a plain reader can still show itself in a browser.
    if (e instanceof SourceError && brand.source_kind === "website") return e;
    throw e;
  });
  const isUnread = read instanceof SourceError;
  const { tour, note } = await walkSite(deps, brand, isUnread ? brand.source_url : read.siteUrl);
  if (isUnread && !tour.notes.length) throw note?.problem ? new SourceError(`${read.message} ${note.problem}`) : read;
  const have = isUnread ? [] : read.docs;
  return { docs: [...have, ...tourDocs(tour, have)], note: { ...(isUnread ? EMPTY_READING_NOTE : read.note), tour: note } };
}

export type MadeBrief = {
  briefId: string;
  version: number;
  sources: number;
  /** Quotes from real people the research found and the brief was written with. */
  heard: number;
  /** Why the research found nothing, when it failed. The brief is still written, from the sources alone. */
  researchError?: string;
};

/**
 * Searches for what real people say about the problem. It only makes the brief better, so when it fails the brief is
 * written from the sources alone and the reason is kept on the job's result.
 */
async function hearAudience(deps: BriefDeps, { name, own }: { name: string; own: string | null }, sources: Parameters<BriefDeps["ai"]["research"]>[0]["sources"]) {
  // Research searches the web with what it reads, so what is behind the client's sign-in stays out of it.
  const open = sources.filter((s) => s.kind !== "app");
  if (!open.length) return { heard: [] as AudienceQuote[], researchError: "there was nothing public to search from" };
  try {
    const research = await deps.ai.research({ name, sources: open, own });
    return { heard: research.quotes as AudienceQuote[] };
  } catch (e) {
    return { heard: [] as AudienceQuote[], researchError: why(e) };
  }
}

/**
 * Reads the brand's repository or website, walks through the live site, searches for how its audience talks about the problem, and writes a draft
 * Brand Brief from both. The draft is a new version; nothing in the product runs from it until the founder approves it.
 */
export async function makeBrief(deps: BriefDeps, input: { brandId: string; /** The founder's own description of the company. */ own?: string | null }): Promise<MadeBrief> {
  const own = input.own ?? null;
  const brand = await deps.store.loadBrand(input.brandId);
  const installation = brand.github_installation_id ? await deps.store.githubInstallationNumber(brand.github_installation_id) : null;
  const [{ docs, note }, corrections] = await Promise.all([gather(deps, brand, installation), deps.store.latestCorrections(brand.id)]);

  const { docs: used, used: record } = fitSources(docs);
  if (!used.length) throw new SourceError("There was nothing to read there. Check the address, or connect the GitHub repository instead.");

  const { heard, researchError } = await hearAudience(deps, { name: brand.name, own }, used);
  const body = await deps.ai.brief({ name: brand.name, sources: used, heard, own, corrections });
  const saved = await deps.store.saveDraftBrief(brand.id, body, record, note);
  return {
    briefId: saved.id,
    version: saved.version,
    sources: used.length,
    heard: heard.length,
    ...(researchError ? { researchError: researchError.slice(0, 500) } : {}),
  };
}
