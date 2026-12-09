import "server-only";
import { tasks } from "@trigger.dev/sdk";
import { failStaleJobs } from "@lore/brand";
import type { BrandJobKind } from "@lore/shared";
import { getTriggerEnv } from "@lore/shared/env";
import { UserError } from "@/lib/action-helpers";
import { createAdminClient } from "@/lib/supabase/admin";

const UNIQUE_VIOLATION = "23505";

const WORKING_ON: Record<BrandJobKind, string> = {
  brief: "writing the brief",
  calendar: "planning the calendar",
  week: "writing this week's videos",
  report: "making the report",
};

/**
 * Creates a `brand_jobs` row and starts the `brand-job` task for it. The database allows one queued or running job of
 * each kind per brand, so a double click lands here as "already working on that", never as two calendars.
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
  if (error?.code === UNIQUE_VIOLATION) throw new UserError(`Already ${WORKING_ON[kind]}. This page updates when it is done.`);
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
