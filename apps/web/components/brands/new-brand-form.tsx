"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MAX_OWN_WORDS_CHARS, nameFromSource, parseBrandSource } from "@lore/shared";
import { createBrand } from "@/app/app/(shell)/brands/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DemoLoginFields, demoLoginFrom, WHY_A_LOGIN } from "./demo-login-fields";
import { ConnectGithub, RepoPicker, type RepoChoice } from "./github-source";

export type { RepoChoice };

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

const BAD_ADDRESS = "That does not look like a website. Try something like yourcompany.com.";
const APPEAR = "animate-[page-enter_220ms_ease-out_backwards]";

export function NewBrandForm({ installation, repos, githubReady, initialError, prefill }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<"website" | "github">(installation ? "github" : (prefill?.mode ?? "website"));
  const [wantedRepo, setWantedRepo] = useState(prefill?.mode === "github" ? prefill.repo : null);
  const [name, setName] = useState(prefill?.name ?? "");
  /** Until they type a name themselves, it follows the address. */
  const [isNameTheirs, setNameTheirs] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError ? (ERRORS[initialError] ?? "Something went wrong.") : null);
  const [hasLogin, setHasLogin] = useState(false);
  const [pending, start] = useTransition();
  const mustConnect = mode === "github" && !installation;

  const suggestName = (suggested: string) => {
    if (!isNameTheirs) setName(suggested);
  };

  /** Checks the address as they leave the field. A GitHub link moves them to the GitHub way in. */
  function readAddress(text: string): string | null {
    if (!text.trim()) return null;
    const source = parseBrandSource(text);
    if (source?.kind === "github" && githubReady) {
      setWantedRepo(source.repo);
      setMode("github");
      return null;
    }
    const isWebsite = source?.kind === "website";
    setAddressError(isWebsite ? null : source ? "We cannot read GitHub yet. Use your website instead." : BAD_ADDRESS);
    if (!isWebsite) return null;
    suggestName(nameFromSource(source));
    return source.url;
  }

  function submit(form: HTMLFormElement) {
    setError(null);
    const data = new FormData(form);
    const url = mode === "website" ? readAddress(String(data.get("url") ?? "")) : null;
    if (mode === "website" && !url) return form.querySelector<HTMLInputElement>("#url")?.focus();
    const answers = { name, own: String(data.get("own") ?? ""), login: hasLogin ? demoLoginFrom(data) : null };
    start(async () => {
      const r = url
        ? await createBrand({ source_kind: "website", source_url: url, ...answers })
        : await createBrand({ source_kind: "github", installation: installation ?? "", repo: String(data.get("repo") ?? ""), ...answers });
      if (r.ok) router.push(`/app/brands/${r.brandId}/brief${r.isLoginLost ? "?login=lost" : ""}`);
      else setError(r.error);
    });
  }

  const alert = error ? (
    <p role="alert" className="text-sm text-risk-caution">
      {error}
    </p>
  ) : null;

  const switchSource =
    mode === "github" || githubReady ? (
      <QuietButton onClick={() => (setError(null), setMode(mode === "github" ? "website" : "github"))}>{mode === "github" ? "Use a website instead" : "Use a GitHub repo instead"}</QuietButton>
    ) : null;

  if (mustConnect) {
    return (
      <div className={`space-y-5 ${APPEAR}`}>
        <ConnectGithub wantedRepo={wantedRepo} isReady={githubReady} />
        {alert}
        {switchSource}
      </div>
    );
  }

  return (
    <form
      // Before the page is ready a plain submit must not put the password in the address.
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
      className={`space-y-7 ${APPEAR}`}
    >
      <div>
        {mode === "website" ? (
          <div className="space-y-2">
            <Label htmlFor="url">Your website</Label>
            <Input
              id="url"
              name="url"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              required
              maxLength={500}
              placeholder="yourcompany.com"
              defaultValue={prefill?.mode === "website" ? prefill.url : undefined}
              aria-invalid={addressError ? true : undefined}
              aria-describedby={addressError ? "url-error" : undefined}
              onChange={() => setAddressError(null)}
              onBlur={(e) => readAddress(e.target.value)}
            />
            {addressError ? (
              <p id="url-error" role="alert" className="text-sm text-risk-caution">
                {addressError}
              </p>
            ) : null}
          </div>
        ) : (
          <RepoPicker repos={repos} wantedRepo={wantedRepo} onPick={(repo) => suggestName(repo ? nameFromSource({ kind: "github", repo }) : "")} />
        )}
        {switchSource}
      </div>

      <div className="space-y-2">
        <Label htmlFor="name">Company name</Label>
        <Input
          id="name"
          name="name"
          required
          maxLength={80}
          autoComplete="organization"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setNameTheirs(e.target.value !== "");
          }}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="own">Tell us about it in your own words</Label>
        <p id="own-hint" className="text-sm text-ink-secondary">
          What is it, who is it for, and what do you sell? A sentence or two is enough.
        </p>
        <Textarea
          id="own"
          name="own"
          required
          minLength={10}
          maxLength={MAX_OWN_WORDS_CHARS}
          rows={4}
          aria-describedby="own-hint"
          placeholder="We help people make soda shop drinks at home. It’s for parents who host parties. We sell a deck of 52 recipe cards."
        />
      </div>

      <div>
        <QuietButton isExpanded={hasLogin} onClick={() => setHasLogin(!hasLogin)}>
          {hasLogin ? "Go on without a demo login" : "Do customers sign in? Add a demo login (optional)"}
        </QuietButton>
        {hasLogin ? (
          <div className={`mt-3 space-y-4 ${APPEAR}`}>
            <p className="text-sm text-ink-secondary">{WHY_A_LOGIN}</p>
            <DemoLoginFields />
          </div>
        ) : null}
      </div>

      <div className="space-y-3">
        {alert}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Starting…" : "Write my brief"}
        </Button>
        <p className="text-center text-sm text-ink-secondary">This takes a few minutes.</p>
      </div>
    </form>
  );
}

/** For the ways few people need: there when looked for, out of the way when not. */
function QuietButton({ isExpanded, onClick, children }: { isExpanded?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-expanded={isExpanded} onClick={onClick} className="min-h-11 rounded-md text-left text-sm font-medium text-accent transition-opacity duration-100 hover:underline active:opacity-60">
      {children}
    </button>
  );
}
