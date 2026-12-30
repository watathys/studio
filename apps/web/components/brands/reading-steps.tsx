"use client";

import { useEffect, useState } from "react";

type Step = { label: string; from: number };

const TICK_MS = 1000;

/** The walk opens pages one by one in a real browser, so it takes most of the time. */
const WALK_AND_WRITE: Step[] = [
  { label: "Walking through your live site, signed in if you gave us a demo login", from: 20 },
  { label: "Working out what it is, who it is for and the angle", from: 180 },
  { label: "Writing your brief", from: 240 },
];
const SLOW_AFTER_S = 480;

function stepsFor(kind: "github" | "website", source: string): Step[] {
  return kind === "github"
    ? [
        { label: `Opening ${source}, read-only`, from: 0 },
        { label: "Skipping anything that looks like a key or password", from: 4 },
        { label: "Reading the README and the docs", from: 9 },
        ...WALK_AND_WRITE,
      ]
    : [
        { label: `Opening ${source}`, from: 0 },
        { label: "Reading the home page and pages like pricing and about", from: 5 },
        ...WALK_AND_WRITE,
      ];
}

/**
 * The wait while a brief is written. The job reports no progress of its own, so the steps advance by time, and the last
 * one is never ticked off: the page swaps to the brief itself when the job finishes (BrandLive refreshes it).
 */
export function ReadingSteps({ kind, source, startedAt }: { kind: "github" | "website"; source: string; startedAt: string }) {
  const started = new Date(startedAt).getTime();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const elapsed = now === null ? 0 : Math.max(0, (now - started) / 1000);
  const steps = stepsFor(kind, source);
  const current = steps.reduce((at, s, i) => (elapsed >= s.from ? i : at), 0);
  const slow = elapsed > SLOW_AFTER_S;

  return (
    <section aria-labelledby="reading-heading" className="max-w-xl space-y-6 rounded-3xl border border-border bg-canvas-card p-6 shadow-subtle sm:p-8">
      <div>
        <h2 id="reading-heading" className="type-display text-[28px] text-navy-950 tracking-tight">
          Reading {kind === "github" ? "your repo" : "your site"}
        </h2>
        <p className="mt-1 text-ink-secondary">Usually a few minutes. You can leave this page; the brief will be here.</p>
      </div>
      <ol className="space-y-3" aria-live="polite">
        {steps.map((s, i) => {
          const state = i < current ? "done" : i === current ? "now" : "later";
          return (
            <li key={s.label} className="flex items-start gap-3" aria-current={state === "now" ? "step" : undefined}>
              <Mark state={state} />
              <span className={state === "later" ? "text-ink-secondary" : state === "now" ? "font-semibold" : undefined}>{s.label}</span>
            </li>
          );
        })}
      </ol>
      {slow ? <p className="text-sm text-ink-secondary">This is taking longer than usual. It is still going; big sites and repos take a little longer.</p> : null}
    </section>
  );
}

function Mark({ state }: { state: "done" | "now" | "later" }) {
  if (state === "done")
    return (
      <span aria-label="Done" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-white">
        <svg viewBox="0 0 16 16" className="size-3" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  if (state === "now")
    return <span aria-label="In progress" className="mt-0.5 size-5 shrink-0 rounded-full border-2 border-accent border-t-transparent motion-safe:animate-spin" />;
  return <span aria-label="Not started" className="mt-0.5 size-5 shrink-0 rounded-full border border-border-strong" />;
}
