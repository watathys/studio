import type { SupabaseClient } from "@supabase/supabase-js";
import { JobRowSchema, type Database, type JobProgress, type JobRow } from "@lore/shared";

export type ClaimedJob = JobRow;

/** The `jobs` table as a worker sees it. Tests use a fake. */
export interface JobQueue {
  /** Takes the next job of these types (marks it running with this worker's name), or null. */
  claim(types: string[]): Promise<ClaimedJob | null>;
  /** Says "still alive" and optionally what the page should show. False = the lease is gone (the job was taken over). */
  heartbeat(jobId: string, progress?: JobProgress): Promise<boolean>;
  complete(jobId: string, result: unknown): Promise<void>;
  /** Ends the job as failed, or puts it back in the queue for another try when `retry` is set. */
  fail(jobId: string, message: string, retry: boolean): Promise<void>;
  /** Gives the job back untouched (the worker is shutting down), so another worker takes it now. */
  release(jobId: string): Promise<void>;
}

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

export function supabaseJobQueue(db: SupabaseClient<Database>, opts: { workerId: string; styleKinds: string[] }): JobQueue {
  const { workerId } = opts;
  // Every write names the worker and the running state: a job that was taken over is no longer ours to touch.
  const owned = (jobId: string) => ({ id: jobId, locked_by: workerId, status: "running" as const });

  return {
    async claim(types) {
      const { data, error } = await db.rpc("claim_job", { p_worker: workerId, p_types: types, p_style_kinds: opts.styleKinds });
      if (error) fail("claim a job", error);
      const row = (data ?? [])[0];
      return row ? JobRowSchema.parse(row) : null;
    },

    async heartbeat(jobId, progress) {
      const patch = { heartbeat_at: new Date().toISOString(), ...(progress ? { progress } : {}) };
      const { data, error } = await db.from("jobs").update(patch).match(owned(jobId)).select("id");
      if (error) fail("heartbeat", error);
      return (data ?? []).length > 0;
    },

    async complete(jobId, result) {
      const { error } = await db
        .from("jobs")
        .update({ status: "succeeded", result: result as never, finished_at: new Date().toISOString(), locked_by: null })
        .match(owned(jobId));
      if (error) fail("finish job", error);
    },

    async fail(jobId, message, retry) {
      const patch = retry
        ? { status: "queued" as const, locked_by: null, heartbeat_at: null, progress: null, result: { error: message } }
        : { status: "failed" as const, result: { error: message }, finished_at: new Date().toISOString(), locked_by: null };
      const { error } = await db.from("jobs").update(patch).match(owned(jobId));
      if (error) fail("fail job", error);
    },

    async release(jobId) {
      const { error } = await db
        .from("jobs")
        // The try was not the job's fault: do not count it.
        .update({ status: "queued", locked_by: null, heartbeat_at: null, progress: null })
        .match(owned(jobId));
      if (error) fail("release job", error);
    },
  };
}
