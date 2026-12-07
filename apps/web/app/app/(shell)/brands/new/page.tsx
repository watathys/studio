import { installationToken, listInstallationRepos } from "@lore/brand";
import { IdSchema } from "@lore/shared";
import { getGithubAppEnv } from "@lore/shared/env";
import { NewBrandForm, type RepoChoice } from "@/components/brands/new-brand-form";
import { requireUser } from "@/lib/creators/session";

export const metadata = { title: "New brand · Lore Studio" };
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

export default async function NewBrandPage({ searchParams }: { searchParams: Promise<{ installation?: string; error?: string }> }) {
  const { installation, error } = await searchParams;
  const { supabase } = await requireUser("/app/brands/new");
  const repos = await reposFor(installation ?? null, supabase);
  const githubReady = getGithubAppEnvSafe();

  return (
    <div>
      <h1 className="text-4xl font-black leading-none tracking-tight sm:text-5xl">New brand</h1>
      <p className="mb-8 mt-3 max-w-xl text-muted-foreground">
        Tell us where to read about your product. We write a Brand Brief from it: what it is, who it is for, the angle, the pillars, and what never to say. You edit it and approve it before anything is made.
      </p>
      <NewBrandForm installation={repos.length ? (installation ?? null) : null} repos={repos} githubReady={githubReady} initialError={error ?? null} />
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
