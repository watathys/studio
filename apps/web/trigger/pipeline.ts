import { logger, task, wait } from "@trigger.dev/sdk";
import type { HookLetter, Resolution } from "@lore/shared";
import { createServiceClient } from "@lore/worker-render/voice";
import { channelsFromEnv, notifyDraftReady, supabaseNotifyStore } from "@lore/worker-render/notify";
import { runFinal, runPipeline, supabasePipelineStore, type PipelineDeps } from "@lore/worker-render/pipeline";
import { planTask } from "./plan";
import { soundTask } from "./sound";

export type PipelineTaskPayload = {
  projectId: string;
  /** The queued plan job from the voice step. Leave out to start at sound (the plan is already saved). */
  planJobId?: string;
};

/**
 * Everything after the voice, as one run that keeps going when the user closes the laptop:
 * plan > sound > render draft > qa > notify.
 *
 * - plan and sound are Trigger.dev tasks (they call Claude and ElevenLabs);
 * - render and qa are `jobs` rows that a render worker claims (Mac now, Modal later); this run waits for them
 *   with `wait.for`, which costs nothing while it sleeps;
 * - every step has a `jobs` row, the render also `renders` and `render_shots` rows, which the page watches live.
 * No automatic retries: a re-run would spend model credits again. A failed run says what failed and the page
 * offers a retry.
 */
export const pipelineTask = task({
  id: "pipeline",
  // Compute time only. Waiting for a render worker is checkpointed and not counted.
  maxDuration: 3600,
  retry: { maxAttempts: 1 },
  run: async (payload: PipelineTaskPayload) => {
    const db = createServiceClient();
    return runPipeline(payload, {
      ...pipelineDeps(db),
      steps: {
        async plan(planJobId) {
          const result = await planTask.triggerAndWait({ jobId: planJobId, pipeline: true });
          if (!result.ok) throw new Error(`planning failed: ${result.error instanceof Error ? result.error.message : String(result.error)}`);
          return result.output.status === "done" ? "done" : result.output.status;
        },
        async sound(projectId) {
          const result = await soundTask.triggerAndWait({ projectId });
          if (!result.ok) throw new Error(`sound failed: ${result.error instanceof Error ? result.error.message : String(result.error)}`);
          return result.output.status === "skipped" ? { status: "skipped", note: result.output.reason } : { status: "done" };
        },
        notify: (projectId, info) => notify(db, projectId, info),
      },
    });
  },
});

export type FinalTaskPayload = {
  projectId: string;
  /** 1080x1920 (default) or, on Pro, 1440x2560. */
  resolution?: Resolution;
  /** Which hooks to render. Default: every hook the video has. */
  hooks?: HookLetter[];
};

/** A final render of the latest shot list: render > qa. The user starts it from the page when the draft is good. */
export const finalTask = task({
  id: "final",
  maxDuration: 3600,
  retry: { maxAttempts: 1 },
  run: async (payload: FinalTaskPayload) =>
    runFinal(payload, { ...pipelineDeps(createServiceClient()), steps: { plan: unused, sound: unused, notify: unused } }),
});

const unused = async (): Promise<never> => {
  throw new Error("this step is not part of a final render");
};

const pipelineDeps = (db: ReturnType<typeof createServiceClient>): Omit<PipelineDeps, "steps"> => ({
  store: supabasePipelineStore(db),
  sleep: (ms) => wait.for({ seconds: Math.max(1, Math.round(ms / 1000)) }).then(() => undefined),
  log: (message, data) => logger.info(message, data),
});

async function notify(db: ReturnType<typeof createServiceClient>, projectId: string, info: { flagged: number }) {
  const result = await notifyDraftReady(projectId, info, { store: supabaseNotifyStore(db), ...channelsFromEnv() });
  if (result.notes.length) logger.info("notify", { notes: result.notes });
  return result;
}
