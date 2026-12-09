import type { JobView } from "@/lib/brands/data";
import { RunButton } from "./run-button";
import type { ActionResult } from "@/lib/action-helpers";

const WORKING: Record<JobView["kind"], string> = {
  brief: "Reading your site and writing the Brand Brief…",
  calendar: "Planning the next 30 days…",
  week: "Writing this week's videos…",
  report: "Making the report…",
};

const FAILED: Record<JobView["kind"], string> = {
  brief: "Writing the brief did not work",
  calendar: "Planning the calendar did not work",
  week: "Writing this week's videos did not work",
  report: "The report did not work",
};

/** What is happening in the background, and what went wrong last time, with a button to try again where there is one. */
export function JobBanner({ active, lastFailed, retry }: { active: JobView[]; lastFailed: JobView[]; retry: Partial<Record<JobView["kind"], () => Promise<ActionResult>>> }) {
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
      {lastFailed
        .filter((j) => !active.some((a) => a.kind === j.kind))
        .map((j) => {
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
