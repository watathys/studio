"use client";

import { AlertTriangle, Check, Circle, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  contactSheet,
  latestRenderJob,
  pipelineSteps,
  qaSummary,
  toJobView,
  toShotView,
  upsertJob,
  upsertShot,
  type HookLetter,
  type JobEventRow,
  type JobView,
  type ShotEventRow,
  type ShotView,
  type Step,
} from "@lore/shared";
import { renderFinal, rerunPipeline } from "@/app/app/projects/[id]/render-actions";
import { NotifyButton } from "@/components/render/notify-button";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Video = { hook: HookLetter; kind: "draft" | "final"; url: string };

type Props = {
  projectId: string;
  initialJobs: JobView[];
  initialShots: ShotView[];
  videos: Video[];
  canPro: boolean;
  vapidPublicKey: string | undefined;
};

function StepIcon({ step }: { step: Step }) {
  if (step.status === "succeeded") return <Check className="size-4 text-emerald-600" aria-label="done" />;
  if (step.status === "running") return <Loader2 className="size-4 animate-spin" aria-label="working" />;
  if (step.status === "failed" || step.status === "canceled") return <AlertTriangle className="size-4 text-destructive" aria-label="failed" />;
  return <Circle className="size-4 text-muted-foreground" aria-label={step.status === "queued" ? "queued" : "waiting"} />;
}

/**
 * Plan > sound > render > check > tell you, live. Subscribes to this project's `jobs` and `render_shots` rows with
 * Supabase Realtime, so "Rendering draft: shot 12 of 28" counts up and the contact sheet fills in by itself.
 */
export function RenderSection({ projectId, initialJobs, initialShots, videos, canPro, vapidPublicKey }: Props) {
  const router = useRouter();
  const [jobs, setJobs] = useState(initialJobs);
  const [shots, setShots] = useState(initialShots);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // New data from the server (after a refresh) replaces what we hold.
  useEffect(() => setJobs(initialJobs), [initialJobs]);
  useEffect(() => setShots(initialShots), [initialShots]);

  useEffect(() => {
    const supabase = createClient();
    const filter = `project_id=eq.${projectId}`;
    const channel = supabase
      .channel(`render-${projectId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "jobs", filter }, (e) => {
        const view = e.eventType === "DELETE" ? null : toJobView(e.new as JobEventRow);
        if (view) setJobs((cur) => upsertJob(cur, view));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "render_shots", filter }, (e) => {
        const view = e.eventType === "DELETE" ? null : toShotView(e.new as ShotEventRow);
        if (view) setShots((cur) => upsertShot(cur, view));
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [projectId]);

  const steps = useMemo(() => pipelineSteps(jobs), [jobs]);
  const sheet = useMemo(() => contactSheet(jobs, shots), [jobs, shots]);
  const qa = useMemo(() => qaSummary(jobs), [jobs]);
  const render = latestRenderJob(jobs);
  const failed = steps.find((s) => s.status === "failed" || s.status === "canceled");
  const active = steps.some((s) => s.status === "queued" || s.status === "running");
  const draftDone = steps.find((s) => s.type === "render")?.status === "succeeded" && render?.kind === "draft";
  const started = steps.some((s) => s.status !== "waiting");

  if (!started && sheet.length === 0 && videos.length === 0) return null;

  const total = render?.progress?.total || sheet.length;
  const act = (fn: () => ReturnType<typeof renderFinal>) => {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  };

  return (
    <section aria-labelledby="render-heading" className="space-y-5">
      <div>
        <h2 id="render-heading" className="text-xl font-black tracking-tight">
          Draft video
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">It keeps going when you close this page. We will tell you when the draft is ready.</p>
      </div>

      <ol className="space-y-2" aria-label="Pipeline steps">
        {steps.map((s) => (
          <li key={s.type} className={cn("flex items-center gap-3 text-sm", s.status === "waiting" && "text-muted-foreground", s.status === "running" && "font-semibold")}>
            <StepIcon step={s} />
            <span role={s.status === "running" ? "status" : undefined}>{s.label}</span>
            {s.error && <span className="text-destructive">: {s.error}</span>}
          </li>
        ))}
      </ol>

      {sheet.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Contact sheet · {sheet.filter((s) => s.status === "done" || s.status === "cached").length} of {total} shots
          </p>
          <ul className="grid grid-cols-6 gap-2 sm:grid-cols-8 md:grid-cols-10" aria-label="Shots">
            {sheet.map((s) => (
              <li
                key={s.shotId}
                title={`${s.shotId}: ${s.status}`}
                className={cn(
                  "relative aspect-[9/16] overflow-hidden rounded-md border bg-muted",
                  s.status === "rendering" && "animate-pulse border-foreground",
                  s.status === "failed" && "border-destructive",
                )}
              >
                {s.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a small data: URI, nothing to optimise
                  <img src={s.thumb} alt={`Shot ${s.shotId}`} className="size-full object-cover" />
                ) : s.status === "failed" ? (
                  <AlertTriangle className="absolute inset-0 m-auto size-4 text-destructive" aria-label="failed" />
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}

      {qa && (
        <p className="text-sm">
          {qa.fixed > 0 && <span>{qa.fixed} shot{qa.fixed === 1 ? " was" : "s were"} fixed automatically. </span>}
          {qa.flagged > 0 ? <span className="font-semibold">{qa.flagged} still need{qa.flagged === 1 ? "s" : ""} a look.</span> : <span>No problems found.</span>}
        </p>
      )}

      {videos.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{videos[0]!.kind === "final" ? "Final" : "Draft"} · {videos.length} {videos.length === 1 ? "hook" : "hooks"}, one body</p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {videos.map((v) => (
              <li key={v.hook}>
                <video src={v.url} controls playsInline preload="none" className="aspect-[9/16] w-full rounded-md border bg-black" aria-label={`Hook ${v.hook}`} />
                <p className="mt-1 text-center text-sm font-semibold">Hook {v.hook}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {videos.length > 0 && (
          <Button asChild variant="brand" size="sm">
            <Link href={`/app/projects/${projectId}/review`}>Review and leave notes</Link>
          </Button>
        )}
        {failed && !active && (
          <Button variant="outline" size="sm" disabled={pending} onClick={() => act(() => rerunPipeline(projectId))}>
            Try the render again
          </Button>
        )}
        {draftDone && !active && (
          <>
            <Button size="sm" disabled={pending} onClick={() => act(() => renderFinal(projectId, "1080x1920"))}>
              Render the finals (1080 × 1920)
            </Button>
            {canPro && (
              <Button variant="outline" size="sm" disabled={pending} onClick={() => act(() => renderFinal(projectId, "1440x2560"))}>
                Pro: 1440 × 2560
              </Button>
            )}
          </>
        )}
        {active && <NotifyButton publicKey={vapidPublicKey} />}
      </div>
      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
