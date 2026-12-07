import type { Brand, BrandBrief, BriefSource, SourceDoc } from "@lore/shared";
import type { BrandAi } from "./ai";
import { fitSources } from "../sources/bundle";
import { SourceError } from "../net/public-fetch";
import { installationToken, parseRepo, readRepo, type GithubApp, type GithubFetch } from "../sources/github";
import { readWebsite } from "../sources/website";

/** What writing a brief reads and writes. */
export interface BriefStore {
  loadBrand(brandId: string): Promise<Brand>;
  /** GitHub's number for one of our installation rows. Null if the row is gone (the founder removed the app). */
  githubInstallationNumber(installationId: string): Promise<number | null>;
  /** Saves a new draft as the next version. Returns its id and number. */
  saveDraftBrief(brandId: string, body: BrandBrief, sources: BriefSource[]): Promise<{ id: string; version: number }>;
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

async function readFromSource(deps: BriefDeps, brand: Brand, installation: number | null): Promise<SourceDoc[]> {
  if (brand.source_kind === "website") return (await readWebsite(brand.source_url)).docs;
  if (!brand.github_repo || !installation) throw new SourceError("This brand's GitHub connection is gone. Connect the repository again.");
  if (!deps.github) throw new SourceError("GitHub is not set up on this server (the GitHub App's settings are missing).");
  const token = await installationToken(deps.github, installation, deps.fetchGithub);
  return readRepo(token, parseRepo(brand.github_repo), deps.fetchGithub);
}

/**
 * Reads the brand's repository or website and writes a draft Brand Brief from it. The draft is a new version; nothing
 * in the product runs from it until the founder approves it.
 */
export async function makeBrief(deps: BriefDeps, input: { brandId: string }): Promise<{ briefId: string; version: number; sources: number }> {
  const brand = await deps.store.loadBrand(input.brandId);
  const installation = brand.github_installation_id ? await deps.store.githubInstallationNumber(brand.github_installation_id) : null;
  const docs = await (deps.readSources ?? ((b, i) => readFromSource(deps, b, i)))(brand, installation);

  const { docs: used, used: record } = fitSources(docs);
  if (!used.length) throw new SourceError("There was nothing to read there. Check the address, or connect the GitHub repository instead.");

  const body = await deps.ai.brief({ name: brand.name, sources: used });
  const saved = await deps.store.saveDraftBrief(brand.id, body, record);
  return { briefId: saved.id, version: saved.version, sources: used.length };
}
