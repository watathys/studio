import { task, tasks } from "@trigger.dev/sdk";
import { createServiceClient } from "@lore/worker-render/voice";

export type PlanTaskPayload = { jobId: string };

/**
 * "Plan again" on a project: a new film from the voice that is already recorded. The `pipeline` task does all of it;
 * this only looks up whose job it is.
 */
export const planTask = task({
  id: "plan",
  retry: { maxAttempts: 1 },
  run: async ({ jobId }: PlanTaskPayload) => {
    const { data: job, error } = await createServiceClient().from("jobs").select("project_id").eq("id", jobId).eq("type", "plan").single();
    if (error) throw new Error(`load the plan job: ${error.message}`);
    await tasks.trigger("pipeline", { projectId: job.project_id, planJobId: jobId });
  },
});
