import { PlanJobResultSchema, type PlanJobResult, type ShotList } from "@lore/shared";
import type { ModelClient } from "../clients/anthropic";
import { planShotList } from "./plan-shot-list";
import type { DrawingLibrary } from "./cast-world";
import type { PlanProject, StillSheet } from "./types";

/** Everything the plan job needs from the outside world. The Supabase version lives in apps/web/trigger. */
export interface PlanStore {
  /** Marks a queued `plan` job running and returns what it is for; null when it is not queued (taken or done). */
  claimJob(jobId: string): Promise<{ projectId: string; voiceRunId: string } | null>;
  /** A newer plan job for the same project exists (the user re-ran the voice). */
  hasNewerPlanJob(jobId: string, projectId: string): Promise<boolean>;
  /** The script, hooks, voice timings and style pack for one voice run. Throws a plain-English Error when something is missing. */
  loadProject(projectId: string, voiceRunId: string): Promise<PlanProject>;
  /** Inserts the next `shot_lists` version and returns its number. */
  saveVersion(projectId: string, list: ShotList, note: string): Promise<number>;
  annotate(projectId: string, version: number, note: string): Promise<void>;
  /** Queues a `still` render for that version, waits for the worker, and returns the contact sheets (null if it never answers). */
  renderStills(projectId: string, version: number): Promise<StillSheet[] | null>;
  /** The drawings this project's company may use again. */
  library?(projectId: string): Promise<DrawingLibrary | undefined>;
  finishJob(jobId: string, outcome: { status: "succeeded"; result: PlanJobResult } | { status: "failed"; error: string } | { status: "canceled" }): Promise<void>;
}

export type PlanJobOutcome = { status: "done"; result: PlanJobResult } | { status: "skipped" } | { status: "superseded" };

export async function runPlanJob(jobId: string, deps: { store: PlanStore; client?: ModelClient }): Promise<PlanJobOutcome> {
  const { store } = deps;
  const job = await store.claimJob(jobId);
  if (!job) return { status: "skipped" };

  try {
    if (await store.hasNewerPlanJob(jobId, job.projectId)) {
      await store.finishJob(jobId, { status: "canceled" });
      return { status: "superseded" };
    }

    const project = await store.loadProject(job.projectId, job.voiceRunId);
    // The library saves work, it is never needed: without it everything is drawn new.
    const library = await store.library?.(job.projectId).catch((error: unknown) => { console.error("drawing library not available:", error); return undefined; });
    const plan = await planShotList(project, {
      ...(library ? { library } : {}),
      ...(deps.client ? { client: deps.client } : {}),
      saveVersion: (list, note) => store.saveVersion(job.projectId, list, note),
      annotate: (version, note) => store.annotate(job.projectId, version, note),
      renderStills: (version) => store.renderStills(job.projectId, version),
    });

    const result = PlanJobResultSchema.parse({
      versions: plan.versions.map((v) => v.version),
      final_version: plan.version,
      critiqued: plan.critiqued,
    });
    await store.finishJob(jobId, { status: "succeeded", result });
    return { status: "done", result };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await store.finishJob(jobId, { status: "failed", error: message.slice(0, 1000) }).catch(() => undefined);
    throw error;
  }
}
