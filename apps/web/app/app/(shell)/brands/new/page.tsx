import { installationToken, listInstallationRepos } from "@lore/brand";
import { IdSchema, nameFromSource, parseBrandSource, STEP_ORDER, STEP_PROMISE, STEP_TITLES } from "@lore/shared";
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
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Connect your business"
        description="Point Lore at your GitHub repo or your website. It reads what your business does and what you are shipping, then writes a Brand Brief for you to approve."
      />
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_320px] lg:gap-12">
        <NewBrandForm installation={repos.length ? (installation ?? null) : null} repos={repos} githubReady={githubReady} initialError={error ?? null} prefill={prefill} />
        <aside aria-labelledby="next-heading">
          <h2 id="next-heading" className="text-[15px] font-semibold text-ink">
            What happens next
          </h2>
          <ol className="relative mt-4 space-y-5 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-border">
            {STEP_ORDER.map((id, i) => (
              <li key={id} className="relative flex gap-4">
                <span className={`relative z-10 grid size-7 shrink-0 place-items-center rounded-full text-[12px] font-semibold ${i === 0 ? "bg-accent text-white" : "bg-canvas-card text-ink-muted ring-1 ring-border-strong"}`}>{i + 1}</span>
                <span className="pt-0.5">
                  <span className="block text-sm font-medium text-ink">{STEP_TITLES[id]}</span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-secondary">{STEP_PROMISE[id]}</span>
                </span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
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
