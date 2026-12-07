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

    async finish(jobId, outcome) {
      const patch =
        outcome.status === "succeeded"
          ? { status: "succeeded" as const, result: outcome.result as never, error: null }
          : { status: "failed" as const, error: outcome.error.slice(0, 2000) };
      must("finish job", await db.from("brand_jobs").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", jobId).select("id"));
    },
  };
}

/** A job that has been running this long was lost (the task crashed or was killed). */
export const STALE_RUNNING_MIN = 45;
/** A job nobody picked up this long after it was made never got its task started. */
export const STALE_QUEUED_MIN = 15;

/**
 * Fails jobs that will never finish, so the page stops saying "working" and the one-at-a-time rule lets the founder
 * try again. Returns how many it cleared.
 */
export async function failStaleJobs(db: Db, now = new Date()): Promise<number> {
  const ago = (min: number) => new Date(now.getTime() - min * 60_000).toISOString();
  const lost = { status: "failed" as const, error: "This took too long and was stopped. Try again.", finished_at: now.toISOString() };
  const [running, queued] = await Promise.all([
    db.from("brand_jobs").update(lost).eq("status", "running").lt("started_at", ago(STALE_RUNNING_MIN)).select("id"),
    db.from("brand_jobs").update(lost).eq("status", "queued").lt("created_at", ago(STALE_QUEUED_MIN)).select("id"),
  ]);
  return must("fail stale jobs", running).length + must("fail stale jobs", queued).length;
}
