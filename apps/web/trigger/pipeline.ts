import { logger, task, wait } from "@trigger.dev/sdk";
import type { HookLetter, Resolution } from "@lore/shared";
import { createServiceClient } from "@lore/worker-render/voice";
import { channelsFromEnv, notifyDraftReady, supabaseNotifyStore } from "@lore/worker-render/notify";
import { runFinal, runPipeline, supabasePipelineStore, type PipelineDeps } from "@lore/worker-render/pipeline";
import { giveRoundBack, moveVideos } from "@lore/brand";
import { stores } from "./brand/deps";
import { pictureWebsite } from "./plan/film";
import { soundTask } from "./sound";

export type PipelineTaskPayload = {
  projectId: string;
  /** The queued plan job from the voice step: make a new film from that recording. */
  planJobId?: string;
  /** Notes on the newest film, to work into its next version (from the revise task). */
  noteIds?: string[];
};

/**
 * Everything after the voice, as one run that keeps going when the user closes the laptop.
 *
 * - A narrated video is a film: the render worker has Claude build it in code, scene by scene (workers/render/src/film).
 * - A spec ad is drawn from its saved shot list: sound > render draft > qa.
 * - The worker claims its work from the `jobs` table; this run waits for it with `wait.for`, which costs nothing.
 * - Every step has a `jobs` row, and a render also `renders` and `render_shots` rows, which the page watches live.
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
    const running = runPipeline(payload, {
      ...pipelineDeps(db),
      steps: {
        pictures: (projectId) => pictureWebsite(db, projectId, (message, data) => logger.info(message, data)),
        async sound(projectId) {
          const result = await soundTask.triggerAndWait({ projectId });
          if (!result.ok) throw new Error(`sound failed: ${result.error instanceof Error ? result.error.message : String(result.error)}`);
          return result.output.status === "skipped" ? { status: "skipped", note: result.output.reason } : { status: "done" };
        },
        notify: (projectId, info) => notify(db, projectId, info),
      },
    });
    // Notes that could not be worked in: the film they were written on is still good, so it goes back to Review with them.
    const settled = payload.noteIds?.length ? running.catch((e: unknown) => backToReview(db, payload.projectId).then(() => Promise.reject(e))) : running;
    return settled.finally(() => moveOn(db));
  },
});

const NOTES_FAILED = "Something went wrong on our side while working in your notes. They are still here: press Regenerate to try again. This round was not counted.";

async function backToReview(db: ReturnType<typeof createServiceClient>, projectId: string): Promise<void> {
  try {
    await giveRoundBack(stores(db).video, projectId, NOTES_FAILED);
  } catch (e) {
    logger.error("could not put the video back in Review", { error: e instanceof Error ? e.message : String(e) });
  }
}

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
  run: async (payload: FinalTaskPayload) => {
    const db = createServiceClient();
    return runFinal(payload, { ...pipelineDeps(db), steps: { pictures: unused, sound: unused, notify: unused } }).finally(() => moveOn(db));
  },
});

/** A brand's video moves to its next tab the moment it is done. The five-minute pass does the same, only later. */
async function moveOn(db: ReturnType<typeof createServiceClient>): Promise<void> {
  try {
    await moveVideos({ store: stores(db).move, log: (message, data) => logger.info(message, data) });
  } catch (e) {
    logger.warn("could not move the video on", { error: e instanceof Error ? e.message : String(e) });
  }
}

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
