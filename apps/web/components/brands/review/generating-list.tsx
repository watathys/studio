"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { videoLabel, makingOf, upsertRow, type JobEventRow, type Making } from "@lore/shared";
import { tryAgain } from "@/app/app/(shell)/brands/[id]/review/actions";
import type { MakingEntry } from "@/lib/brands/review";
import { subscribeLive } from "@/lib/supabase/live";
import { cn } from "@/lib/utils";
import { RunButton } from "../run-button";

/** The videos being made, with the step each is on, and the ones that stopped. */
export function GeneratingList({ entries }: { entries: readonly MakingEntry[] }) {
  return (
    <ul className="divide-y divide-border rounded-2xl border border-border bg-canvas-card shadow-subtle">
      {entries.map((e) => (
        <li key={e.item.id} className="p-5 sm:p-6">
          <p className="text-[13px] text-ink-muted">
            {videoLabel(e.item)}
            {e.item.status === "rendering" ? " · Final" : e.item.revision_rounds ? ` · Round ${e.item.revision_rounds} of changes` : ""}
          </p>
          <h2 className="mt-0.5 font-serif text-xl leading-snug text-navy-950">{e.item.title}</h2>
          {e.item.status === "failed" ? <Stopped entry={e} /> : <Progress entry={e} status={e.item.status === "rendering" ? "rendering" : "approved"} />}
        </li>
      ))}
    </ul>
  );
}

function Stopped({ entry: { item } }: { entry: MakingEntry }) {
  return (
    <div className="mt-3 space-y-3">
      <p role="alert" className="flex max-w-[65ch] items-start gap-2 text-[15px] text-ink">
        <AlertTriangle className="mt-1 size-4 shrink-0 text-risk-caution" aria-hidden />
        <span>{item.note ?? "Something went wrong while this video was made."}</span>
      </p>
      <RunButton action={tryAgain.bind(null, item.brand_id, item.id)}>Try again</RunButton>
    </div>
  );
}

function Progress({ entry, status }: { entry: MakingEntry; status: "approved" | "rendering" }) {
  const rows = useJobRows(entry.projectId, entry.jobs);
  const making = useMemo(() => makingOf({ status, revision_rounds: entry.item.revision_rounds, purpose: entry.item.purpose }, rows), [status, entry.item.revision_rounds, entry.item.purpose, rows]);
  return (
    <>
      <Steps making={making} />
      <p role="status" className={cn("mt-3 flex items-center gap-2 text-sm", making.failed ? "text-risk-caution" : "text-ink-secondary")}>
        {making.failed ? <AlertTriangle className="size-4 shrink-0" aria-hidden /> : <Loader2 className="size-4 shrink-0 text-accent motion-safe:animate-spin" aria-hidden />}
        {making.label}
      </p>
    </>
  );
}

/** The steps as a bar with names: done, the one it is on, and what is left. */
function Steps({ making }: { making: Making }) {
  return (
    <ol className="mt-4 flex max-w-md gap-1.5" aria-label="Steps">
      {making.steps.map((name, i) => {
        const done = i < making.done;
        const current = i === making.done;
        return (
          <li key={name} aria-current={current ? "step" : undefined} className={cn("flex-1 text-[13px]", current ? "font-semibold text-ink" : "text-ink-muted")}>
            <span className={cn("mb-1.5 block h-1.5 rounded-full", done ? "bg-accent" : !current ? "bg-border-subtle" : making.failed ? "bg-risk-caution" : "bg-accent/40")} />
            {name}
            {done ? <span className="sr-only"> (done)</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

/** The video's job rows, kept up to date by Supabase Realtime. */
function useJobRows(projectId: string, initial: readonly JobEventRow[]): readonly JobEventRow[] {
  const [rows, setRows] = useState(initial);
  useEffect(() => setRows(initial), [initial]);
  useEffect(
    () =>
      subscribeLive((supabase) =>
        supabase.channel(`making-${projectId}`).on("postgres_changes", { event: "*", schema: "public", table: "jobs", filter: `project_id=eq.${projectId}` }, (e) => {
          if (e.eventType !== "DELETE") setRows((cur) => upsertRow(cur, e.new as JobEventRow));
        }),
      ),
    [projectId],
  );
  return rows;
}
