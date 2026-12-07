import { logger, task, tasks } from "@trigger.dev/sdk";
import { runPlanJob } from "@lore/ai";
import { createServiceClient } from "@lore/worker-render/voice";
import { supabasePlanStore } from "./plan/store";

export type PlanTaskPayload = {
  jobId: string;
  /** Set by the `pipeline` task, which runs the next steps itself. */
  pipeline?: boolean;
};

/**
 * Pipeline step: script > voice > PLAN > sound > render > qa > notify.
 * Claude Opus plans every shot, then reviews its own draft against stills the render worker makes.
 * Every version lands in `shot_lists`. A re-run starts from scratch (Opus is not cheap), so no
 * automatic retries: the job row says what failed, and the user can try again.
 * When the plan is done, the `pipeline` task carries on with sound > render draft > qa > notify (unless it
 * is the one that started this run).
 */
export const planTask = task({
  id: "plan",
  // Two Opus calls per round, plus waiting for the stills worker (up to 12 minutes a round).
  maxDuration: 3600,
  retry: { maxAttempts: 1 },
  run: async (payload: PlanTaskPayload) => {
    const db = createServiceClient();
    const outcome = await runPlanJob(payload.jobId, { store: supabasePlanStore(db) });

    if (outcome.status === "done" && !payload.pipeline) {
      try {
        const { data: job } = await db.from("jobs").select("project_id").eq("id", payload.jobId).single();
        if (job) await tasks.trigger("pipeline", { projectId: job.project_id });
      } catch (e) {
        // The plan itself is saved; the pipeline can be started again for the project.
        logger.warn("plan done, but the pipeline task could not be triggered", { error: e instanceof Error ? e.message : String(e) });
      }
    }
    return outcome;
  },
});
