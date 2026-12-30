import { installationToken, listInstallationRepos } from "@lore/brand";
import { IdSchema, nameFromSource, parseBrandSource } from "@lore/shared";
import { getGithubAppEnv } from "@lore/shared/env";
import { PageHeader } from "@/components/app/page-header";
import { NewBrandForm, type Prefill, type RepoChoice } from "@/components/brands/new-brand-form";
import { cleanRepoName } from "@/lib/brands/github";
import { requireUser } from "@/lib/creators/session";

export const metadata = { title: "Connect your business · Lore Studio" };
export const dynamic = "force-dynamic";

async function reposFor(installationRow: string | null, supabase: Awaited<ReturnType<typeof requireUser>>["supabase"]): Promise<RepoChoice[]> {
  const id = IdSchema.safeParse(installationRow);
  if (!id.success) return [];
  // RLS: only installations of the user's own workspaces are visible.
  const { data } = await supabase.from("github_installations").select("installation_id").eq("id", id.data).maybeSingle();
  if (!data) return [];
  try {
    const env = getGithubAppEnv();
    const token = await installationToken({ appId: env.GITHUB_APP_ID, privateKey: env.GITHUB_APP_PRIVATE_KEY }, Number(data.installation_id));
    return (await listInstallationRepos(token)).map(({ fullName, description, isPrivate }) => ({ fullName, description, isPrivate }));
  } catch (e) {
    console.error("[brands] could not list repositories:", e instanceof Error ? e.message : e);
    return [];
  }
}

/** What the founder pasted on the landing page (`source`), or the repo they picked before installing the GitHub App (`repo`). */
function prefillFrom(source: string | undefined, repo: string | undefined): Prefill | null {
  const fromRepo = cleanRepoName(repo);
  const parsed = fromRepo ? ({ kind: "github", repo: fromRepo } as const) : parseBrandSource(source ?? "");
  if (!parsed) return null;
  const name = nameFromSource(parsed);
  return parsed.kind === "github" ? { mode: "github", name, repo: parsed.repo } : { mode: "website", name, url: parsed.url };
}

type Search = { installation?: string; error?: string; source?: string; repo?: string };

export default async function NewBrandPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { installation, error, source, repo } = await searchParams;
  const prefill = prefillFrom(source, repo);
  const back = source ? `/app/brands/new?source=${encodeURIComponent(source)}` : "/app/brands/new";
  const { supabase } = await requireUser(back);
  const repos = await reposFor(installation ?? null, supabase);
  const githubReady = getGithubAppEnvSafe();

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Connect your business" description="We read your website and write a brief about your company. You check it before we make any videos." />
      <NewBrandForm installation={repos.length ? (installation ?? null) : null} repos={repos} githubReady={githubReady} initialError={error ?? null} prefill={prefill} />
    </div>
  );
}

function getGithubAppEnvSafe(): boolean {
  try {
    getGithubAppEnv();
    return true;
  } catch {
    return false;
  }
}
