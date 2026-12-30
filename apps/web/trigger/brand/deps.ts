import { createClient } from "@supabase/supabase-js";
import { researchTeam, type ResearchTeam } from "@lore/ai";
import { brandAi, BrandError, brandStores, publishAdapters, readPublicPage, tokenRefresher, type FindsDeps, type JobDeps, type ResearchDeps } from "@lore/brand";
import type { Database } from "@lore/shared";
import { getAtonomEnv, getGithubAppEnv, getPublishEnv, getSocialEnv, getSupabaseServerEnv } from "@lore/shared/env";
import { siteWalk } from "./tour";

type Log = (message: string, data?: Record<string, unknown>) => void;

/** The service-role client for tasks (no `server-only` here: tasks do not run inside Next). */
export function serviceDb() {
  const env = getSupabaseServerEnv();
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** The GitHub App, if this deployment has one set up. Without it, only websites can be read. */
function githubApp() {
  try {
    const env = getGithubAppEnv();
    return { appId: env.GITHUB_APP_ID, privateKey: env.GITHUB_APP_PRIVATE_KEY };
  } catch {
    return undefined;
  }
}

/** The Atonom key, or a message the founder can act on. */
function atonomKey(): string {
  try {
    return getAtonomEnv().ATONOM_API_KEY;
  } catch (e) {
    throw new BrandError("The research team is not connected yet: add the Atonom key and restart the worker.", { cause: e });
  }
}

/** The research team in Atonom. The key is read when somebody is asked something, so what needs no research runs without it. */
function teamFor(brandName: string): ResearchTeam {
  const team = () => researchTeam(`Lore Studio: ${brandName}`, { apiKey: atonomKey() });
  return {
    search: async (queries) => team().search(queries),
    sources: async (about) => team().sources(about),
    complaints: async (about) => team().complaints(about),
  };
}

/** Finding things out: Atonom searches, and we open the pages. */
export const research: ResearchDeps = { team: teamFor, readPage: readPublicPage };

export const adapterFor = () => publishAdapters(getPublishEnv());

/** The stores, able to renew sign-ins with the platforms. */
export const stores = (db: ReturnType<typeof serviceDb>) => brandStores(db, tokenRefresher(getSocialEnv()));

export function jobDeps(db: ReturnType<typeof serviceDb>, log: Log): JobDeps {
  const s = brandStores(db);
  const ai = brandAi();
  return {
    jobs: s.jobs,
    brief: { store: s.brief, ai, github: githubApp(), tour: siteWalk(db, log), log },
    ideas: { store: s.ideas, finds: s.finds, ai, ...research, log },
    scripts: { store: s.scripts, ai, ...research, log },
    report: { store: s.report, ai },
  };
}

/** What filling the hidden list of finds needs. */
export function findsDeps(db: ReturnType<typeof serviceDb>): FindsDeps {
  const s = brandStores(db);
  return { store: s.ideas, finds: s.finds, team: research.team };
}
