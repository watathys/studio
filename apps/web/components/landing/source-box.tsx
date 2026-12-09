"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { ArrowRight, GitBranch } from "lucide-react";
import { parseBrandSource } from "@lore/shared";
import { Button } from "@/components/ui/button";

/**
 * The landing page's one input: paste a GitHub repo or a website. We check it here so a typo is caught before sign-in,
 * then hand it to the new-brand page, which signs the visitor in first if needed and keeps the link through it.
 */
export function SourceBox() {
  const router = useRouter();
  const inputId = useId();
  const errorId = useId();
  const [error, setError] = useState<string | null>(null);

  function submit(form: FormData) {
    const text = String(form.get("source") ?? "");
    const source = parseBrandSource(text);
    if (!source) {
      setError("Paste a GitHub repository (github.com/you/app) or your website (yourapp.com).");
      return;
    }
    setError(null);
    const value = source.kind === "github" ? `github.com/${source.repo}` : source.url;
    router.push(`/app/brands/new?source=${encodeURIComponent(value)}`);
  }

  return (
    <form action={submit} className="w-full max-w-xl" noValidate>
      <label htmlFor={inputId} className="sr-only">
        Your GitHub repository or website
      </label>
      <div
        className={`flex flex-col gap-2 rounded-2xl border bg-canvas-card p-2 shadow-[0_1px_2px_rgb(var(--navy-950-rgb)/0.06),0_12px_32px_-16px_rgb(var(--navy-950-rgb)/0.18)] transition-[border-color,box-shadow] duration-150 focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15 sm:flex-row sm:items-center ${
          error ? "border-risk-caution" : "border-border-strong"
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5 pl-3">
          <GitBranch className="size-[18px] shrink-0 text-ink-muted" aria-hidden />
          <input
            id={inputId}
            name="source"
            type="text"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            placeholder="github.com/you/your-app or yourapp.com"
            aria-invalid={error ? true : undefined}
            aria-describedby={errorId}
            className="h-12 min-w-0 flex-1 bg-transparent font-mono text-[15px] text-ink outline-none placeholder:font-sans placeholder:text-ink-faint focus-visible:outline-none"
            style={{ outline: "none" }}
          />
        </div>
        <Button type="submit" size="lg" className="group shrink-0">
          Make my first video
          <ArrowRight className="transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
        </Button>
      </div>
      <p
        id={errorId}
        role={error ? "alert" : undefined}
        className={`mt-3 pl-1 text-sm ${error ? "text-risk-caution" : "text-ink-muted"}`}
      >
        {error ?? "Read-only access. We skip anything that looks like a key."}
      </p>
    </form>
  );
}
