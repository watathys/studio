import "server-only";
import { tasks } from "@trigger.dev/sdk";
import type { JobType } from "@lore/shared";
import { getTriggerEnv } from "@lore/shared/env";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Creates a `jobs` row and starts the Trigger.dev task of the same name.
 * Jobs are machine-made (members can only read them), so this uses the service role.
 * If the task cannot be started the job is marked failed, so the UI can offer a retry.
 */
export async function enqueueJob(projectId: string, type: JobType, payload: Record<string, unknown>) {
  const admin = createAdminClient();
  const { data: job, error } = await admin
    .from("jobs")
    .insert({ project_id: projectId, type, payload: payload as never })
    .select("id")
    .single();
  if (error || !job) throw new Error(`enqueue ${type} failed: ${error?.message}`);

  try {
    getTriggerEnv(); // fail fast, naming the missing variable
    await tasks.trigger(type, { jobId: job.id });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await admin
      .from("jobs")
      .update({ status: "failed", result: { error: `could not start the ${type} task: ${message}` }, finished_at: new Date().toISOString() })
      .eq("id", job.id);
    throw new Error(`could not start the ${type} task: ${message}`);
  }
  return job.id;
}
