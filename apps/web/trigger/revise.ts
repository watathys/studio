import { logger, task, tasks } from "@trigger.dev/sdk";
import { runReviseJob } from "@lore/ai";
import { createServiceClient } from "@lore/worker-render/voice";
import { supabaseReviseStore } from "./revise/store";

export type ReviseTaskPayload = { jobId: string };

/**
 * "Apply N notes" on the review page. Claude turns the open notes into patches on the shots they are about,
 * the result is saved as the next shot list version, and the `pipeline` task draws it (sound > render draft >
 * qa > notify; the plan is already saved, so it starts at sound). No automatic retries: a re-run would spend
 * model credits again, and a failed job says why so the page can show it.
 */
export const reviseTask = task({
  id: "revise",
  maxDuration: 600,
  retry: { maxAttempts: 1 },
  run: async (payload: ReviseTaskPayload) => {
    const db = createServiceClient();
    const outcome = await runReviseJob(payload.jobId, { store: supabaseReviseStore(db) });
    if (outcome.status === "done") {
      try {
        await tasks.trigger("pipeline", { projectId: outcome.projectId });
      } catch (e) {
        // The new version is saved; "Try the render again" on the project page starts the pipeline.
        logger.warn("notes applied, but the pipeline task could not be triggered", { error: e instanceof Error ? e.message : String(e) });
      }
    }
    return outcome;
  },
});
