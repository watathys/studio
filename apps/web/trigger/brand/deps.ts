import { createClient } from "@supabase/supabase-js";
import { brandAi, brandStores, createPublishAdapter, type JobDeps } from "@lore/brand";
import type { Database } from "@lore/shared";
import { getGithubAppEnv, getPublishEnv, getSupabaseServerEnv } from "@lore/shared/env";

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

export const publishAdapter = () => createPublishAdapter(getPublishEnv());

export function jobDeps(db: ReturnType<typeof serviceDb>, log: (message: string, data?: Record<string, unknown>) => void): JobDeps {
  const stores = brandStores(db);
  const ai = brandAi();
  return {
    jobs: stores.jobs,
    brief: { store: stores.brief, ai, github: githubApp() },
    calendar: { store: stores.calendar, ai },
    week: { store: stores.week, ai, log },
    report: { store: stores.report, ai },
  };
}
