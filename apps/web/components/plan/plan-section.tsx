"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { replan } from "@/app/app/projects/[id]/actions";
import { Button } from "@/components/ui/button";

type Props = {
  projectId: string;
  job: { status: "queued" | "running" | "succeeded" | "failed" | "canceled"; error: string | null } | null;
  versions: { version: number; note: string | null }[];
  /** The voice is made, so planning can be started. */
  voiceReady: boolean;
};

export function PlanSection({ projectId, job, versions, voiceReady }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const working = pending || job?.status === "queued" || job?.status === "running";
  const latest = versions.at(-1);

  const run = () => {
    setError(null);
    startTransition(async () => {
      const res = await replan(projectId);
      if (!res.ok) setError(res.error);
      else if (res.planError) setError(res.planError);
      router.refresh();
    });
  };

  return (
    <section aria-labelledby="plan-heading" className="space-y-4">
      <div>
        <h2 id="plan-heading" className="text-xl font-black tracking-tight">
          Shot list
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Planned once the voice is ready. Claude plans every shot, then looks at its own draft and fixes the weakest ones before you see it.
        </p>
      </div>

      {working && (
        <p className="flex items-center gap-2 text-sm font-semibold" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          {versions.length > 0 ? "Reviewing the draft… a few more minutes." : "Planning the shots… this takes a few minutes."}
        </p>
      )}

      {!working && job?.status === "failed" && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          The shots could not be planned{job.error ? `: ${job.error}` : "."}
        </p>
      )}

      {latest && (
        <div className="rounded-lg border bg-card p-4">
          <p className="font-black">
            Draft 1 <span className="font-normal text-muted-foreground">(version {latest.version})</span>
          </p>
          <ol className="mt-3 space-y-2 text-sm">
            {versions.map((v) => (
              <li key={v.version} className={v.version === latest.version ? "font-semibold" : "text-muted-foreground"}>
                <span className="mr-2 text-xs uppercase tracking-wide">v{v.version}</span>
                {v.note ?? "Planned."}
              </li>
            ))}
          </ol>
        </div>
      )}

      {voiceReady && !working && (
        <Button variant="outline" size="sm" onClick={run}>
          {latest || job?.status === "failed" ? "Plan the shots again" : "Plan the shots"}
        </Button>
      )}

      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
