"use client";

import { usePathname } from "next/navigation";
import type { JobView } from "@/lib/brands/data";
import { RunButton } from "./run-button";
import type { ActionResult } from "@/lib/action-helpers";

const WORKING: Record<JobView["kind"], string> = {
  brief: "Reading your site and writing the Brand Brief…",
  calendar: "Coming up with new video ideas and looking up the true stories…",
  week: "Writing your scripts. Each one takes about a minute…",
  report: "Making the report…",
  script: "Writing a script again. It takes about a minute…",
};

const FAILED: Record<JobView["kind"], string> = {
  brief: "Writing the brief did not work",
  calendar: "Writing new ideas did not work",
  week: "Writing the scripts did not work",
  report: "The report did not work",
  script: "Writing the script again did not work, so the old one is still there",
};

/** The tab a job's result shows up in. Other tabs do not mention it, except the overview. */
const TAB: Record<JobView["kind"], string> = { brief: "/brief", calendar: "/ideas", week: "/generate", script: "/generate", report: "/reports" };
/** These show their progress in the tab itself, video by video. */
const SHOWN_THERE: ReadonlySet<JobView["kind"]> = new Set(["week", "script"]);

type Props = { brandId: string; active: JobView[]; lastFailed: JobView[]; retry: Partial<Record<JobView["kind"], () => Promise<ActionResult>>> };

/** What is happening in the background, and what went wrong last time, with a button to try again where there is one. */
export function JobBanner({ brandId, active: allActive, lastFailed: allFailed, retry }: Props) {
  const tab = usePathname().slice(`/app/brands/${brandId}`.length);
  const active = allActive.filter((j) => tab === "" || (TAB[j.kind] === tab && !SHOWN_THERE.has(j.kind)));
  const lastFailed = allFailed.filter((j) => (tab === "" || TAB[j.kind] === tab) && !allActive.some((a) => a.kind === j.kind));
  if (!active.length && !lastFailed.length) return null;
  return (
    <div className="mb-6 space-y-2" aria-live="polite">
      {active.map((j) => (
        <p key={j.id} className="flex items-center gap-3 rounded-2xl border border-accent-border bg-accent-subtle px-4 py-3 text-sm font-medium text-ink">
          <span className="size-4 shrink-0 rounded-full border-2 border-accent border-t-transparent motion-safe:animate-spin" aria-hidden />
          <span>
            {WORKING[j.kind]} <span className="font-normal text-ink-secondary">This page updates when it is done.</span>
          </span>
        </p>
      ))}
      {lastFailed.map((j) => {
          const again = retry[j.kind];
          return (
            <div key={j.id} role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-risk-caution-border bg-risk-caution-bg px-4 py-3 text-sm text-ink">
              <span>
                <span className="font-semibold">{FAILED[j.kind]}.</span> {j.error}
              </span>
              {again ? (
                <RunButton action={again} size="sm" variant="outline">
                  Try again
                </RunButton>
              ) : null}
            </div>
          );
        })}
    </div>
  );
}
