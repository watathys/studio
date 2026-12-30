import { BrandJobKindSchema } from "@lore/shared";
import type { JobStore } from "../engine/job";
import { must, type Db } from "./db";

export function jobStore(db: Db): JobStore {
  return {
    async claim(jobId) {
      // Conditional: of two runs started for the same job, exactly one gets it.
      const r = await db
        .from("brand_jobs")
        .update({ status: "running", started_at: new Date().toISOString() })
        .eq("id", jobId)
        .eq("status", "queued")
        .select("id, brand_id, kind, payload, created_by");
      const row = must("claim job", r)[0];
      return row ? { id: row.id, brandId: row.brand_id, kind: BrandJobKindSchema.parse(row.kind), payload: row.payload, createdBy: row.created_by } : null;
    },

    async saveProgress(jobId, work) {
      must("save progress", await db.from("brand_jobs").update({ result: work as never }).eq("id", jobId).eq("status", "running").select("id"));
    },

    async finish(jobId, outcome) {
      const patch =
        outcome.status === "succeeded"
          ? { status: "succeeded" as const, result: outcome.result as never, error: null }
          : { status: "failed" as const, error: outcome.error.slice(0, 2000) };
      must("finish job", await db.from("brand_jobs").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", jobId).select("id"));
    },
  };
}

/** A job that has been running this long was lost (the task crashed or was killed). Longer than the task's own limit of an hour. */
export const STALE_RUNNING_MIN = 65;
/** A job nobody picked up this long after it was made never got its task started. */
export const STALE_QUEUED_MIN = 15;

/** Shown when a job was queued but no worker ever picked it up (for example, the task runner was offline). */
export const NEVER_STARTED_ERROR = "It never started: the background worker was not running. Try again.";
/** Shown when a job started but did not finish in time (the task crashed or was killed). */
export const TOO_LONG_ERROR = "This took too long and was stopped. Try again.";

export type JobTiming = { status: string; created_at: string; started_at: string | null };

/** Why a queued or running job will never finish, or null while it still might. Pure, so pages can use it to stop saying "working". */
export function staleJobError(job: JobTiming, now = new Date()): string | null {
  const minutesSince = (iso: string) => (now.getTime() - Date.parse(iso)) / 60_000;
  if (job.status === "queued" && minutesSince(job.created_at) > STALE_QUEUED_MIN) return NEVER_STARTED_ERROR;
  if (job.status === "running" && job.started_at && minutesSince(job.started_at) > STALE_RUNNING_MIN) return TOO_LONG_ERROR;
  return null;
}

/**
 * Fails jobs that will never finish, so the page stops saying "working" and the one-at-a-time rule lets the founder
 * try again. Pass a brand to clear only its jobs (before a retry). Returns how many it cleared.
 */
export async function failStaleJobs(db: Db, now = new Date(), brandId?: string): Promise<number> {
  const ago = (min: number) => new Date(now.getTime() - min * 60_000).toISOString();
  const failed = (error: string) => ({ status: "failed" as const, error, finished_at: now.toISOString() });
  const scoped = <Q extends { eq: (column: string, value: string) => Q }>(q: Q) => (brandId ? q.eq("brand_id", brandId) : q);
  const [running, queued] = await Promise.all([
    scoped(db.from("brand_jobs").update(failed(TOO_LONG_ERROR)).eq("status", "running")).lt("started_at", ago(STALE_RUNNING_MIN)).select("id"),
    scoped(db.from("brand_jobs").update(failed(NEVER_STARTED_ERROR)).eq("status", "queued")).lt("created_at", ago(STALE_QUEUED_MIN)).select("id"),
  ]);
  return must("fail stale jobs", running).length + must("fail stale jobs", queued).length;
}
