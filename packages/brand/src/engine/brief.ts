import { EMPTY_READING_NOTE, type AudienceQuote, type Brand, type BrandBrief, type BriefSource, type ReadingNote, type SourceDoc } from "@lore/shared";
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
  /** Saves a new draft as the next version. Returns its id and number. */
  saveDraftBrief(brandId: string, body: BrandBrief, sources: BriefSource[], note: ReadingNote): Promise<{ id: string; version: number }>;
}

export type BriefDeps = {
  store: BriefStore;
  ai: BrandAi;
  /** The GitHub App's identity; without it only websites can be read. */
  github?: GithubApp;
  fetchGithub?: GithubFetch;
  /** Replaces the reading of sources (tests). */
  readSources?: (brand: Brand, installation: number | null) => Promise<SourceDoc[]>;
};

async function readFromSource(deps: BriefDeps, brand: Brand, installation: number | null): Promise<{ docs: SourceDoc[]; note: ReadingNote }> {
  if (brand.source_kind === "website") return { docs: (await readWebsite(brand.source_url)).docs, note: EMPTY_READING_NOTE };
  if (!brand.github_repo || !installation) throw new SourceError("This brand's GitHub connection is gone. Connect the repository again.");
  if (!deps.github) throw new SourceError("GitHub is not set up on this server (the GitHub App's settings are missing).");
  const token = await installationToken(deps.github, installation, deps.fetchGithub);
  const report = await readRepoReport(token, parseRepo(brand.github_repo), deps.fetchGithub);
  return {
    docs: report.docs,
    note: { skipped_sensitive: report.skippedSensitive.slice(0, 200), redactions: report.redactions, skipped_template_readme: report.skippedTemplateReadme },
  };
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
async function hearAudience(deps: BriefDeps, name: string, sources: Parameters<BriefDeps["ai"]["research"]>[0]["sources"]) {
  try {
    const research = await deps.ai.research({ name, sources });
    return { heard: research.quotes as AudienceQuote[] };
  } catch (e) {
    return { heard: [] as AudienceQuote[], researchError: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Reads the brand's repository or website, searches for how its audience talks about the problem, and writes a draft
 * Brand Brief from both. The draft is a new version; nothing in the product runs from it until the founder approves it.
 */
export async function makeBrief(deps: BriefDeps, input: { brandId: string }): Promise<MadeBrief> {
  const brand = await deps.store.loadBrand(input.brandId);
  const installation = brand.github_installation_id ? await deps.store.githubInstallationNumber(brand.github_installation_id) : null;
  const { docs, note } = deps.readSources
    ? { docs: await deps.readSources(brand, installation), note: EMPTY_READING_NOTE }
    : await readFromSource(deps, brand, installation);

  const { docs: used, used: record } = fitSources(docs);
  if (!used.length) throw new SourceError("There was nothing to read there. Check the address, or connect the GitHub repository instead.");

  const { heard, researchError } = await hearAudience(deps, brand.name, used);
  const body = await deps.ai.brief({ name: brand.name, sources: used, heard });
  const saved = await deps.store.saveDraftBrief(brand.id, body, record, note);
  return {
    briefId: saved.id,
    version: saved.version,
    sources: used.length,
    heard: heard.length,
    ...(researchError ? { researchError: researchError.slice(0, 500) } : {}),
  };
}
