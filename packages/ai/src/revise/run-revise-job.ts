import type { ReviseJobResult } from "@lore/shared";
import type { ModelClient } from "../clients/anthropic";
import { reviseShotList } from "./revise-shot-list";
import type { ReviseJobOutcome, ReviseStore } from "./types";

/** What the shot list's note says about where the new version came from. */
const noteFor = (applied: number, summary: string) => `Applied ${applied} note${applied === 1 ? "" : "s"}: ${summary}`.slice(0, 1000);

/**
 * "Apply N notes": reads the notes and the version they were written on, has Claude patch the shots they are
 * about, and saves the result as the next shot list version. The pipeline then draws it (that is the task's job,
 * not this function's). If no note can be turned into a change, nothing is saved and the job fails with the reasons.
 */
export async function runReviseJob(jobId: string, deps: { store: ReviseStore; client?: ModelClient }): Promise<ReviseJobOutcome> {
  const { store } = deps;
  const job = await store.claimJob(jobId);
  if (!job) return { status: "skipped" };

  try {
    const [project, list, notes] = await Promise.all([
      store.loadStyle(job.projectId),
      store.loadList(job.projectId, job.payload.shot_list_version),
      store.loadNotes(job.payload.note_ids),
    ]);
    if (notes.length === 0) throw new Error("Those notes are no longer open (they were already applied or deleted).");

    const revised = await reviseShotList(project, list, notes, deps.client ? { client: deps.client } : {});
    if (!revised.list) {
      const why = revised.skipped.map((s) => s.reason).join(" ");
      throw new Error(`The notes could not be turned into changes. ${why}`.trim());
    }

    const version = await store.saveVersion(job.projectId, revised.list, noteFor(revised.applied.length, revised.summary));
    await store.markApplied(revised.applied);
    const result: ReviseJobResult = { version, applied: revised.applied.length, skipped: revised.skipped.map((s) => ({ note_id: s.note_id, reason: s.reason })) };
    await store.finishJob(jobId, { status: "succeeded", result });
    return { status: "done", projectId: job.projectId, result };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await store.finishJob(jobId, { status: "failed", error: message.slice(0, 1000) }).catch(() => undefined);
    throw error;
  }
}
