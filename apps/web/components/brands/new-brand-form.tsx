"use client";

import Link from "next/link";
import { GitBranch, Globe } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBrand } from "@/app/app/(shell)/brands/actions";

export type RepoChoice = { fullName: string; description: string | null; isPrivate: boolean };

/** What we already know from the link the founder pasted, so they only have to check it. */
export type Prefill = { mode: "github"; name: string; repo: string } | { mode: "website"; name: string; url: string };

type Props = {
  /** Our id of a GitHub connection, once the person came back from GitHub. */
  installation: string | null;
  repos: RepoChoice[];
  githubReady: boolean;
  initialError: string | null;
  prefill: Prefill | null;
};

const ERRORS: Record<string, string> = {
  "github-not-set-up": "GitHub is not set up on this server yet.",
  "github-link": "That GitHub link expired or was not ours. Connect GitHub again.",
  "github-not-yours": "GitHub says that installation is not yours.",
  "github-refused": "GitHub did not let us in. Connect again.",
  "github-failed": "Something went wrong talking to GitHub. Try again.",
};

export function NewBrandForm({ installation, repos, githubReady, initialError, prefill }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<"website" | "github">(installation ? "github" : (prefill?.mode ?? (githubReady ? "github" : "website")));
  const wantedRepo = prefill?.mode === "github" ? prefill.repo : null;
  const repoFound = wantedRepo ? repos.some((r) => r.fullName.toLowerCase() === wantedRepo.toLowerCase()) : false;
  const connectHref = wantedRepo ? `/api/github/connect?repo=${encodeURIComponent(wantedRepo)}` : "/api/github/connect";
  const [error, setError] = useState<string | null>(initialError ? (ERRORS[initialError] ?? "Something went wrong.") : null);
  const [pending, start] = useTransition();

  function submit(form: FormData) {
    setError(null);
    const name = String(form.get("name") ?? "");
    start(async () => {
      const r =
        mode === "website"
          ? await createBrand({ source_kind: "website", name, source_url: String(form.get("url") ?? "") })
          : await createBrand({ source_kind: "github", name, installation: installation ?? "", repo: String(form.get("repo") ?? "") });
      if (r.ok) router.push(`/app/brands/${r.brandId}/brief`);
      else setError(r.error);
    });
  }

  return (
    <form action={submit} className="space-y-6 rounded-3xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-7">
      <div role="tablist" aria-label="Where should we read about it?" className="grid grid-cols-2 gap-1 rounded-xl bg-canvas-subtle p-1 ring-1 ring-inset ring-border-subtle">
        {(["github", "website"] as const).map((m) => {
          const Icon = m === "github" ? GitBranch : Globe;
          return (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium text-ink-secondary transition-[background-color,color,box-shadow,transform] duration-150 hover:text-ink active:scale-[0.98] aria-selected:bg-canvas-card aria-selected:text-ink aria-selected:shadow-subtle"
            >
              <Icon className="size-4" aria-hidden />
              {m === "website" ? "A website" : "A GitHub repo"}
            </button>
          );
        })}
      </div>

      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" required maxLength={80} placeholder="Kazzi Soda" defaultValue={prefill?.name} />
      </div>

      {mode === "website" ? (
        <div className="space-y-2">
          <Label htmlFor="url">Website address</Label>
          <Input id="url" name="url" type="url" required placeholder="https://kazzisoda.com" defaultValue={prefill?.mode === "website" ? prefill.url : undefined} />
          <p className="text-sm text-ink-secondary">We read the home page and a few pages like pricing and about. Only public pages.</p>
        </div>
      ) : installation ? (
        <div className="space-y-2">
          <Label htmlFor="repo">Repository</Label>
          <select
            id="repo"
            name="repo"
            required
            defaultValue={repoFound ? repos.find((r) => r.fullName.toLowerCase() === wantedRepo?.toLowerCase())?.fullName : ""}
            className="h-11 w-full rounded-[10px] border border-border-strong bg-canvas-card px-3 text-[15px] text-ink shadow-subtle focus-visible:border-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/20"
          >
            <option value="">Pick one…</option>
            {repos.map((r) => (
              <option key={r.fullName} value={r.fullName}>
                {r.fullName}
                {r.isPrivate ? " (private)" : ""}
              </option>
            ))}
          </select>
          {wantedRepo && !repoFound ? (
            <p className="text-sm font-semibold">
              {wantedRepo} is not in this list yet. Give our GitHub App access to it, then come back.
            </p>
          ) : null}
          <p className="text-sm text-ink-secondary">
            We can only read: the README, the docs and the project description. Nothing is ever written to your repository.{" "}
            <Link href={connectHref} className="font-medium text-accent hover:underline">
              Add another repository
            </Link>
          </p>
        </div>
      ) : (
        <div className="space-y-2 rounded-2xl border border-dashed border-border-strong bg-canvas-card/50 p-5">
          <p className="text-sm text-ink-secondary">
            {wantedRepo ? (
              <>
                To read <span className="font-mono font-semibold text-ink">{wantedRepo}</span>, install our GitHub App on it.{" "}
              </>
            ) : (
              "Install our GitHub App on the repository. "
            )}
            It asks for read-only access to contents and metadata, nothing else. We skip files that look like keys or passwords.
          </p>
          {githubReady ? (
            <Button asChild variant="outline">
              <Link href={connectHref}>Connect GitHub</Link>
            </Button>
          ) : (
            <p className="text-sm font-semibold">GitHub is not set up on this server yet. Use a website for now.</p>
          )}
        </div>
      )}

      {error ? (
        <p role="alert" className="text-sm text-risk-caution">
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={pending || (mode === "github" && !installation)}>
        {pending ? "Starting…" : "Read it and write the brief"}
      </Button>
    </form>
  );
}
