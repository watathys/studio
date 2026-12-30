import type { ReviseJobResult, WhatChanged } from "@lore/shared";
import { reviseNotes } from "./revise-notes";
import type { RedrawCount, ReviseDeps, ReviseJobOutcome, ReviseNote, ReviseProject, ReviseResult, ReviseStore, ReviseVoice } from "./types";

/** Why the notes could not be worked in, in words the user may read. Any other error is ours to look at. */
export class ReviseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReviseError";
  }
}

export type ReviseJobDeps = Omit<ReviseDeps, "voice"> & {
  store: ReviseStore;
  countRedrawn: (project: ReviseProject) => RedrawCount;
  /** The project's own voice, to say lines again. Without it, notes about the words are skipped. */
  voiceFor?: (projectId: string, project: ReviseProject) => ReviseVoice;
};

/** What the shot list's note says about where the new version came from. */
const noteFor = (applied: number, summary: string) => `Applied ${applied} note${applied === 1 ? "" : "s"}: ${summary}`.slice(0, 1000);

const reasonsOf = (revised: ReviseResult) => [...new Set(revised.skipped.map((s) => s.reason.trim()))].join(" ");

function whatChanged(project: ReviseProject, notes: ReviseNote[], revised: ReviseResult, render: WhatChanged["render"]): WhatChanged {
  const textOf = new Map(notes.map((n) => [n.id, n.text]));
  return {
    from_version: project.version,
    summary: revised.summary.slice(0, 400),
    items: revised.items,
    skipped: revised.skipped.map((s) => ({ note_id: s.note_id, note: (textOf.get(s.note_id) ?? "").slice(0, 2000), reason: s.reason.slice(0, 400) })),
    render,
    ...(revised.soundRequest ? { sound_request: revised.soundRequest } : {}),
  };
}

/**
 * "Regenerate": reads the notes and the version they were written on, works them in, and saves the result as the next
 * shot list version. The pipeline then draws it (that is the task's job, not this function's). If no note can be
 * turned into a change, nothing is saved and the job fails with the reasons.
 */
export async function runReviseJob(jobId: string, deps: ReviseJobDeps): Promise<ReviseJobOutcome> {
  const { store } = deps;
  const job = await store.claimJob(jobId);
  if (!job) return { status: "skipped" };

  try {
    const [project, notes] = await Promise.all([store.loadProject(job.projectId, job.payload.shot_list_version), store.loadNotes(job.payload.note_ids)]);
    if (notes.length === 0) throw new ReviseError("Those notes are no longer open: they were already worked in, or deleted.");

    // A spec ad has nobody speaking in it.
    const voice = project.list.ad ? undefined : deps.voiceFor?.(job.projectId, project);
    const onProgress = async (label: string) => {
      await deps.onProgress?.(label);
      await store.setProgress(jobId, label);
    };
    await onProgress("Reading your notes");
    const revised = await reviseNotes(project, notes, { ...(deps.client ? { client: deps.client } : {}), ...(deps.stillAt ? { stillAt: deps.stillAt } : {}), ...(voice ? { voice } : {}), ...(deps.adTools ? { adTools: deps.adTools } : {}), onProgress });
    if (!revised.list) throw new ReviseError(reasonsOf(revised) || "Your notes could not be turned into changes.");

    // The voice first: the new version must never point at words that were not saved.
    if (revised.respoken.length) await voice!.commit(revised.respoken);
    const changes = whatChanged(project, notes, revised, deps.countRedrawn(project)(project.list, revised.list));
    const version = await store.saveVersion(job.projectId, revised.list, noteFor(revised.applied.length, revised.summary), changes);
    await store.markApplied(revised.applied);
    const result: ReviseJobResult = { version, applied: revised.applied.length, skipped: revised.skipped, changes };
    await store.finishJob(jobId, { status: "succeeded", result });
    return { status: "done", projectId: job.projectId, result };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await store.finishJob(jobId, { status: "failed", error: message.slice(0, 1000) }).catch(() => undefined);
    throw error;
  }
}
