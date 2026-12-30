import "server-only";
import { tasks } from "@trigger.dev/sdk";
import { failStaleJobs } from "@lore/brand";
import type { BrandJobKind } from "@lore/shared";
import { getTriggerEnv } from "@lore/shared/env";
import { UserError } from "@/lib/action-helpers";
import { createAdminClient } from "@/lib/supabase/admin";

const UNIQUE_VIOLATION = "23505";
/** The database does not know this kind of job yet: its migration was not run. */
const CHECK_VIOLATION = "23514";

const WORKING_ON: Record<BrandJobKind, string> = {
  brief: "writing the brief",
  calendar: "writing new ideas",
  week: "writing your scripts",
  report: "making the report",
  script: "writing a script again",
};

/** A job of this kind is already queued or running for the brand. */
export class AlreadyWorkingError extends UserError {
  override name = "AlreadyWorkingError";
}

/**
 * Creates a `brand_jobs` row and starts the `brand-job` task for it. The database allows one queued or running job of
 * each kind per brand, so a double click lands here as "already working on that", never as two batches of ideas.
 * If the task cannot be started the job is marked failed, so the page can offer a retry. Jobs of this brand that will
 * never finish are cleared first, so a job lost while the worker was offline does not block the retry.
 */
export async function enqueueBrandJob(brandId: string, kind: BrandJobKind, payload: Record<string, unknown>, actor: string): Promise<string> {
  const admin = createAdminClient();
  await failStaleJobs(admin, new Date(), brandId);
  const { data: job, error } = await admin
    .from("brand_jobs")
    .insert({ brand_id: brandId, kind, payload: payload as never, created_by: actor })
    .select("id")
    .single();
  if (error?.code === UNIQUE_VIOLATION) throw new AlreadyWorkingError(`Already ${WORKING_ON[kind]}. This page updates when it is done.`);
  if (error?.code === CHECK_VIOLATION) throw new UserError("The database needs its latest update before this can start. Run the newest file in supabase/migrations.");
  if (error || !job) throw new Error(`enqueue ${kind} failed: ${error?.message}`);

  try {
    getTriggerEnv(); // fail fast, naming the missing variable
    await tasks.trigger("brand-job", { jobId: job.id });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[brands] could not start the ${kind} task:`, message);
    await admin
      .from("brand_jobs")
      .update({ status: "failed", error: "We could not start that. Try again in a minute.", finished_at: new Date().toISOString() })
      .eq("id", job.id);
    throw new UserError("We could not start that. Try again in a minute.");
  }
  return job.id;
}

/** Has the research team fill the hidden list ideas can draw from. Nobody waits for it, so failing here is only logged. */
export async function startCollectingFinds(brandId: string): Promise<void> {
  try {
    getTriggerEnv();
    await tasks.trigger("collect-finds", { brandId });
  } catch (e) {
    console.error("[brands] could not start collecting finds:", e instanceof Error ? e.message : e);
  }
}

/**
 * Writes every approved idea that is waiting for a script. When that is going on already, the ones it has
 * not seen yet are picked up as soon as it is done.
 */
export async function startWriting(brandId: string, actor: string): Promise<void> {
  try {
    await enqueueBrandJob(brandId, "week", {}, actor);
  } catch (e) {
    if (!(e instanceof AlreadyWorkingError)) throw e;
  }
}
