import { MAX_REVISION_ROUNDS, type BrandItem, type HookLetter } from "@lore/shared";
import { BrandError } from "./errors";
import type { VideoStore } from "./store";

export type ReviewDeps = {
  store: VideoStore;
  /** Starts turning the notes into a new version of the video. */
  startRevise(projectId: string, version: number, noteIds: string[]): Promise<void>;
  startFinal(projectId: string, hook: HookLetter): Promise<void>;
};

const cannotStart = (what: string, cause: unknown) => new BrandError(`${what} could not be started. Try again in a minute.`, { cause });

async function videoInReview(store: VideoStore, itemId: string): Promise<BrandItem & { project_id: string }> {
  const item = (await store.loadItem(itemId))?.item;
  if (!item) throw new BrandError("That video was not found.");
  if (item.status !== "draft_ready" || !item.project_id) throw new BrandError("This video is not in Review any more. Reload the page.");
  return { ...item, project_id: item.project_id };
}

/**
 * "Regenerate": sends the video back to be made again with the founder's notes. Two rounds at most; after those only
 * the final is left. A round that could not start is given back.
 */
export async function requestChanges(deps: ReviewDeps, itemId: string): Promise<{ round: number }> {
  const { store } = deps;
  const item = await videoInReview(store, itemId);
  if (item.revision_rounds >= MAX_REVISION_ROUNDS) throw new BrandError("Both rounds of changes are used. Make the final now.");
  const notes = await store.openNotes(item.project_id);
  if (!notes || notes.ids.length === 0) throw new BrandError("Add at least one note first, so we know what to change.");

  // Before the item moves: "approved" with a ready project means "the new version is done".
  await store.setProjectStatus(item.project_id, "planning");
  const round = item.revision_rounds + 1;
  if (!(await store.transition(itemId, "draft_ready", { status: "approved", revision_rounds: round, note: null }))) throw new BrandError("This video is already being made again.");
  try {
    await deps.startRevise(item.project_id, notes.version, notes.ids);
  } catch (e) {
    await giveRoundBack(store, item.project_id, "The changes could not be started, so this round was not counted.");
    throw cannotStart("The changes", e);
  }
  return { round };
}

/** Puts a video back in Review as it was, with its round, when the notes could not be turned into a new version. */
export async function giveRoundBack(store: VideoStore, projectId: string, note: string): Promise<boolean> {
  const item = await store.itemOfProject(projectId);
  if (!item || item.status !== "approved" || item.revision_rounds === 0) return false;
  // The item first: with the project ready, an item still "approved" would look like a finished new version.
  const back = await store.transition(item.id, "approved", { status: "draft_ready", revision_rounds: item.revision_rounds - 1, note });
  if (back) await store.setProjectStatus(projectId, "ready");
  return back;
}

/** "Make the final": the full-size video, from the version in Review. */
export async function makeFinal(deps: ReviewDeps, itemId: string, now = new Date()): Promise<void> {
  const { store } = deps;
  const item = await videoInReview(store, itemId);
  if (!item.chosen_hook) throw new BrandError("No hook was chosen for this video.");
  // Claim first, then start, so a double click cannot make two.
  if (!(await store.transition(itemId, "draft_ready", { status: "rendering", final_started_at: now.toISOString(), note: null }))) throw new BrandError("The final is already being made.");
  try {
    await deps.startFinal(item.project_id, item.chosen_hook);
  } catch (e) {
    await store.transition(itemId, "rendering", { status: "draft_ready", final_started_at: null });
    throw cannotStart("The final", e);
  }
}

export type RetryDeps = {
  store: VideoStore;
  startVoice(projectId: string, scriptId: string, voiceId: string): Promise<void>;
  /** A spec ad, from the film of the product on. */
  startSpecAd(projectId: string): Promise<void>;
  /** From planning the pictures on. */
  startPlan(projectId: string, voiceRunId: string): Promise<void>;
  /** From drawing the newest plan on. */
  startDraft(projectId: string): Promise<void>;
};

/**
 * "Try again" on a video that could not be made: carries on from the last step that worked, so nothing is paid for
 * twice. If the founder's notes were never worked into it, the version they were written on goes back to Review.
 */
export async function retryVideo(deps: RetryDeps, itemId: string): Promise<void> {
  const { store } = deps;
  const item = (await store.loadItem(itemId))?.item;
  if (!item || item.status !== "failed" || !item.project_id) throw new BrandError("This video is not waiting for another try.");
  const projectId = item.project_id;
  if (item.revision_rounds > 0 && (await store.openNotes(projectId))?.ids.length) {
    await store.setProjectStatus(projectId, "ready");
    const back = { status: "draft_ready" as const, revision_rounds: item.revision_rounds - 1, note: "Your notes are still here. Press Regenerate to try again; that round was not counted." };
    if (!(await store.transition(itemId, "failed", back))) throw new BrandError("This video is already being tried again.");
    return;
  }
  const made = await store.stepsDone(projectId);
  if (!made) throw new BrandError("The project for this video is gone, so it cannot be made again.");

  // Before the item moves: "approved" with a failed project means "it failed".
  const isAd = item.purpose === "spec_ad";
  await store.setProjectStatus(projectId, isAd || made.hasPlan || made.voiceRunId ? "planning" : "voicing");
  if (!(await store.transition(itemId, "failed", { status: "approved", note: null }))) throw new BrandError("This video is already being tried again.");
  try {
    if (made.hasPlan) await deps.startDraft(projectId);
    else if (isAd) await deps.startSpecAd(projectId);
    else if (made.voiceRunId) await deps.startPlan(projectId, made.voiceRunId);
    else if (made.script) await deps.startVoice(projectId, made.script.id, made.script.voiceId);
    else throw new Error("no approved script to speak");
  } catch (e) {
    await store.transition(itemId, "approved", { status: "failed", note: item.note });
    throw cannotStart("The video", e);
  }
}
