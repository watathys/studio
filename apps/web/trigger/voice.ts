import { logger, task, tasks } from "@trigger.dev/sdk";
import { createServiceClient, runVoiceJob, supabaseVoiceStore } from "@lore/worker-render/voice";

export type VoiceTaskPayload = { jobId: string };

/**
 * Pipeline step: script > VOICE > plan > sound > render > qa > notify.
 * The work lives in @lore/worker-render (audio post-processing with ffmpeg); this task runs it
 * and hands over to `pipeline`, which runs everything after it.
 */
export const voiceTask = task({
  id: "voice",
  run: async (payload: VoiceTaskPayload) => {
    const db = createServiceClient();
    const outcome = await runVoiceJob(payload.jobId, { store: supabaseVoiceStore(db) });

    if (outcome.status === "done") {
      try {
        const { data: plan } = await db.from("jobs").select("project_id").eq("id", outcome.planJobId).single();
        if (!plan) throw new Error("the plan job row is missing");
        await tasks.trigger("pipeline", { projectId: plan.project_id, planJobId: outcome.planJobId });
      } catch (e) {
        // The plan job row is already queued; the pipeline can be started again for it.
        logger.warn("voice done, but the pipeline task could not be triggered", {
          planJobId: outcome.planJobId,
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }
    return outcome;
  },
});
