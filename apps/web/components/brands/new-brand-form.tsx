"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createBrand } from "@/app/app/(shell)/brands/actions";

export type RepoChoice = { fullName: string; description: string | null; isPrivate: boolean };

type Props = {
  /** Our id of a GitHub connection, once the person came back from GitHub. */
  installation: string | null;
  repos: RepoChoice[];
  githubReady: boolean;
  initialError: string | null;
};

const ERRORS: Record<string, string> = {
  "github-not-set-up": "GitHub is not set up on this server yet.",
  "github-link": "That GitHub link expired or was not ours. Connect GitHub again.",
  "github-not-yours": "GitHub says that installation is not yours.",
  "github-refused": "GitHub did not let us in. Connect again.",
  "github-failed": "Something went wrong talking to GitHub. Try again.",
};

export function NewBrandForm({ installation, repos, githubReady, initialError }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<"website" | "github">(installation ? "github" : "website");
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
    <form action={submit} className="max-w-xl space-y-6">
      <div role="tablist" aria-label="Where should we read about it?" className="flex gap-2">
        {(["website", "github"] as const).map((m) => (
          <Button key={m} type="button" role="tab" aria-selected={mode === m} variant={mode === m ? "default" : "outline"} size="sm" onClick={() => setMode(m)}>
            {m === "website" ? "A website" : "A GitHub repository"}
          </Button>
        ))}
      </div>

      <div className="space-y-2">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" required maxLength={80} placeholder="Kazzi Soda" />
      </div>

      {mode === "website" ? (
        <div className="space-y-2">
          <Label htmlFor="url">Website address</Label>
          <Input id="url" name="url" type="url" required placeholder="https://kazzisoda.com" />
          <p className="text-sm text-muted-foreground">We read the home page and a few pages like pricing and about. Only public pages.</p>
        </div>
      ) : installation ? (
        <div className="space-y-2">
          <Label htmlFor="repo">Repository</Label>
          <select id="repo" name="repo" required className="h-12 w-full rounded-md border-2 border-input bg-card px-4 text-base">
            <option value="">Pick one…</option>
            {repos.map((r) => (
              <option key={r.fullName} value={r.fullName}>
                {r.fullName}
                {r.isPrivate ? " (private)" : ""}
              </option>
            ))}
          </select>
          <p className="text-sm text-muted-foreground">
            We can only read: the README, the docs and the project description. Nothing is ever written to your repository.{" "}
            <Link href="/api/github/connect" className="underline">
              Add another repository
            </Link>
          </p>
        </div>
      ) : (
        <div className="space-y-2 rounded-lg border-2 border-dashed border-input p-5">
          <p className="text-sm text-muted-foreground">Install our GitHub App on the repository. It asks for read-only access to contents and metadata, nothing else.</p>
          {githubReady ? (
            <Button asChild variant="outline">
              <Link href="/api/github/connect">Connect GitHub</Link>
            </Button>
          ) : (
            <p className="text-sm font-semibold">GitHub is not set up on this server yet. Use a website for now.</p>
          )}
        </div>
      )}

      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" variant="brand" disabled={pending || (mode === "github" && !installation)}>
        {pending ? "Starting…" : "Read it and write the brief"}
      </Button>
    </form>
  );
}
