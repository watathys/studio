import type { VideoFacts } from "./store";

const MIN = 60_000;
const HOUR = 60 * MIN;

export const VIDEO_TIMING = {
  /** A video being made this long is stuck: a render worker is off, or a run was lost. */
  draftTotalMs: 24 * HOUR,
  /** The final task should have made its render by now, or it never started. */
  finalStartMs: 45 * MIN,
  finalTotalMs: 24 * HOUR,
} as const;

export type VideoAction =
  | { type: "wait" }
  /** The video can be watched: it moves to Review. */
  | { type: "draft_ready" }
  | { type: "draft_failed"; note: string }
  | { type: "finished"; renderId: string; note: string | null }
  /** The draft is still good, so it goes back to Review, where the final can be tried again. */
  | { type: "final_failed"; note: string };

/**
 * What to do next with a video that is being made, from what is known about it. Pure: no clock, no database, so every
 * branch is tested. The scheduler asks this for every video on every pass and does exactly what it says, once.
 */
export function nextAction(facts: VideoFacts, now: Date): VideoAction {
  if (facts.item.status === "approved") return nextForDraft(facts, now);
  if (facts.item.status === "rendering") return nextForFinal(facts, now);
  return { type: "wait" };
}

function nextForDraft({ item, project }: VideoFacts, now: Date): VideoAction {
  if (!project) return { type: "draft_failed", note: "The project for this video is gone." };
  if (project.status === "failed") return { type: "draft_failed", note: "Something went wrong while the video was being made." };
  if (project.status === "ready") return { type: "draft_ready" };
  const age = now.getTime() - Date.parse(item.updated_at);
  return age > VIDEO_TIMING.draftTotalMs ? { type: "draft_failed", note: "This has been going for more than a day, so it was stopped." } : { type: "wait" };
}

function nextForFinal({ item, project, finalRender, finalQa }: VideoFacts, now: Date): VideoAction {
  const age = item.final_started_at ? now.getTime() - Date.parse(item.final_started_at) : 0;
  const tooLong = age > VIDEO_TIMING.finalTotalMs;
  if (!finalRender) return age > VIDEO_TIMING.finalStartMs ? { type: "final_failed", note: "The final never started." } : { type: "wait" };
  if (finalRender.status === "failed") return { type: "final_failed", note: "The final could not be made." };
  if (finalRender.status !== "succeeded") return tooLong ? { type: "final_failed", note: "The final has been going for more than a day, so it was stopped." } : { type: "wait" };

  const checking = finalQa ? finalQa.status === "queued" || finalQa.status === "running" : project?.status !== "ready";
  if (checking && !tooLong) return { type: "wait" };
  return { type: "finished", renderId: finalRender.id, note: checkNote(finalQa) };
}

/** What the quality check has to say. Never a reason to hold the video: the founder picks its day after watching it. */
function checkNote(qa: VideoFacts["finalQa"]): string | null {
  if (qa?.status !== "succeeded") return "The quality check did not run. Watch the video once before you pick a day.";
  if (qa.flagged === 0) return null;
  return `The quality check flagged ${qa.flagged} thing${qa.flagged === 1 ? "" : "s"}. Watch the video once before you pick a day.`;
}
