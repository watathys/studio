import { logger, task, tasks } from "@trigger.dev/sdk";
import { ReviseError, runReviseJob } from "@lore/ai";
import { giveRoundBack } from "@lore/brand";
import { diffClips } from "@lore/renderer/changes";
import { AD_TOOLS } from "@lore/renderer/spec-ad";
import { createServiceClient, packVersionOf, reviseVoice, supabaseReviseVoiceStore } from "@lore/worker-render/revise";
import { stores } from "./brand/deps";
import { stillFromDraft } from "./revise/still";
import { supabaseReviseStore } from "./revise/store";

export type ReviseTaskPayload = { jobId: string };

const OUR_FAULT = "Something went wrong on our side while working in your notes. They are still here: press Regenerate to try again.";

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** A brand's video goes back to Review with its notes, and the round is not counted. Other projects are left as they are. */
async function putBack(db: ReturnType<typeof createServiceClient>, jobId: string, reason: string): Promise<void> {
  const { data: job, error } = await db.from("jobs").select("project_id").eq("id", jobId).maybeSingle();
  if (error || !job) return logger.error("could not find the project of a failed revision", { jobId, error: error?.message });
  await giveRoundBack(stores(db).video, job.project_id, reason);
}

/**
 * "Regenerate" in Review. A narrated video is handed to the film builder (see reviseFilm). For a spec ad, Claude works
 * the notes into the next shot list version (words, timing, picture, sound), and the `pipeline` task draws it (sound > render draft > qa > notify; the plan is already saved, so it starts at sound).
 * No automatic retries: a re-run would spend model credits again. A failure gives the round back, with the reason.
 */
export const reviseTask = task({
  id: "revise",
  maxDuration: 900,
  retry: { maxAttempts: 1 },
  run: async (payload: ReviseTaskPayload) => {
    const db = createServiceClient();
    try {
      const film = await reviseFilm(db, payload.jobId);
      if (film) return film;
      const outcome = await runReviseJob(payload.jobId, {
        store: supabaseReviseStore(db),
        adTools: AD_TOOLS,
        stillAt: stillFromDraft(db),
        voiceFor: (projectId, project) => reviseVoice(projectId, project, { store: supabaseReviseVoiceStore(db) }),
        // Which shots are new does not depend on the size or the style version: both are the same before and after.
        countRedrawn: () => (before, after) => {
          const { shots, redrawn, reused } = diffClips(before, after, { packVersion: packVersionOf(null), resolution: "540x960" });
          return { shots, redrawn: redrawn.length, reused: reused.length, shot_ids: redrawn };
        },
      });
      if (outcome.status === "done") await draw(db, outcome.projectId);
      return outcome;
    } catch (e) {
      const reason = e instanceof ReviseError ? e.message : OUR_FAULT;
      await putBack(db, payload.jobId, reason).catch((again: unknown) => logger.error("could not put the video back in Review", { error: messageOf(again) }));
      throw e;
    }
  },
});

/**
 * Notes on a narrated video go to whoever builds films: the render worker, through the pipeline. A video from before
 * films gets a film made with the notes in mind. Null for a spec ad, and then nothing has been touched.
 */
async function reviseFilm(db: ReturnType<typeof createServiceClient>, jobId: string): Promise<{ status: "handed over" } | null> {
  const store = supabaseReviseStore(db);
  if (await store.isAboutSpecAd(jobId)) return null;
  const claimed = await store.claimJob(jobId);
  if (!claimed) return { status: "handed over" }; // another run has it
  try {
    await tasks.trigger("pipeline", { projectId: claimed.projectId, noteIds: claimed.payload.note_ids });
    await store.finishJob(jobId, { status: "succeeded", result: { film: true } as never });
  } catch (e) {
    await store.finishJob(jobId, { status: "failed", error: messageOf(e) });
    throw e;
  }
  return { status: "handed over" };
}

/** The new version is saved. If drawing it cannot start, the project is marked failed, so "Try again" draws it. */
async function draw(db: ReturnType<typeof createServiceClient>, projectId: string): Promise<void> {
  try {
    await tasks.trigger("pipeline", { projectId });
  } catch (e) {
    logger.error("the notes are in, but the pipeline could not be started", { error: messageOf(e) });
    const { error } = await db.from("projects").update({ status: "failed" }).eq("id", projectId);
    if (error) logger.error("could not mark the project as failed", { error: error.message });
  }
}
