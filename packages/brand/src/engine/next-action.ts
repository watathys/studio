import { MAX_PUBLISH_ATTEMPTS } from "@lore/shared";
import type { WorkFacts } from "./store";

const MIN = 60_000;
const HOUR = 60 * MIN;

export const TIMING = {
  /** The final task should have made its render by now, or it never started. */
  finalStartMs: 45 * MIN,
  /** A final that has not finished in this long is stuck. (A render worker may be off; the founder is told.) */
  finalTotalMs: 24 * HOUR,
  /** A post claimed this long ago with no result means the run that held it died. */
  stalePostingMs: 15 * MIN,
  /** Between attempts at posting. */
  retryDelayMs: 10 * MIN,
  /** Overdue by more than this and it is not posted on its own: a person decides. */
  missedAfterMs: 48 * HOUR,
} as const;

export type Action =
  | { type: "wait" }
  | { type: "start_final" }
  /** The final is done and checked. Goes to `scheduled`, or to `needs_attention` when held. */
  | { type: "finalized"; renderId: string; hold: boolean; note: string | null }
  | { type: "attention"; note: string }
  | { type: "fail"; note: string }
  | { type: "publish" }
  /** The platform has the post (we saved its id) but we never wrote it down. Write it down; do not post again. */
  | { type: "finish_recording"; externalId: string };

/** Marks that the post exists on the platform, stored in `publish_token` ahead of the post row. */
export const PUBLISHED_PREFIX = "published:";

/**
 * What to do next with one item, from what is known about it. Pure: no clock, no database, so every branch is tested.
 * The scheduler asks this for every item on every tick and does exactly what it says, once.
 */
export function nextAction(facts: WorkFacts, now: Date): Action {
  const { item, brand, project, finalRender, finalQa } = facts;
  const t = now.getTime();

  switch (item.status) {
    case "approved": {
      if (!project) return { type: "attention", note: "The project for this video is gone." };
      if (project.status === "failed") return { type: "fail", note: "The draft could not be made. Open the project to see why." };
      return project.status === "ready" ? { type: "start_final" } : { type: "wait" };
    }

    case "rendering": {
      const started = item.final_started_at ? Date.parse(item.final_started_at) : t;
      const age = t - started;
      if (finalRender?.status === "failed") return { type: "fail", note: `The final render failed${finalRender.error ? `: ${finalRender.error}` : "."}` };
      if (!finalRender) {
        return age > TIMING.finalStartMs ? { type: "fail", note: "The final render never started." } : { type: "wait" };
      }
      if (finalRender.status !== "succeeded") {
        return age > TIMING.finalTotalMs ? { type: "attention", note: "The final has been waiting for a render worker for a day. Start one, then try again." } : { type: "wait" };
      }
      // Rendered. The quality check decides whether it may go out without a person looking.
      if (finalQa && (finalQa.status === "queued" || finalQa.status === "running")) {
        return age > TIMING.finalTotalMs ? { type: "attention", note: "The quality check never finished." } : { type: "wait" };
      }
      if (finalQa?.status === "succeeded") {
        const hold = brand.hold_flagged && finalQa.flagged > 0;
        return {
          type: "finalized",
          renderId: finalRender.id,
          hold,
          note: hold ? `The quality check flagged ${finalQa.flagged} thing${finalQa.flagged === 1 ? "" : "s"}. Look at the video, then approve it for posting.` : null,
        };
      }
      // No check result (it failed to run, or was never queued). The final task sets the project `ready` when it ends.
      if (project?.status !== "ready" && age < TIMING.finalTotalMs) return { type: "wait" };
      const hold = brand.hold_flagged;
      return {
        type: "finalized",
        renderId: finalRender.id,
        hold,
        note: hold ? "The quality check did not run. Look at the video, then approve it for posting." : null,
      };
    }

    case "scheduled": {
      if (!brand.auto_post || !brand.social_account_id || !item.final_render_id) return { type: "wait" };
      const due = Date.parse(item.scheduled_for);
      if (due > t) return { type: "wait" };
      if (t - due > TIMING.missedAfterMs) {
        return { type: "attention", note: "This missed its time by more than two days. Post it now, or move it to a new day." };
      }
      // Spread retries out: an item that has already tried is left alone for a few minutes.
      if (item.attempts > 0 && t - Date.parse(item.updated_at) < TIMING.retryDelayMs) return { type: "wait" };
      return { type: "publish" };
    }

    case "posting": {
      if (item.publish_token?.startsWith(PUBLISHED_PREFIX)) {
        // Already on the platform: only the bookkeeping is left, whoever is asking.
        return { type: "finish_recording", externalId: item.publish_token.slice(PUBLISHED_PREFIX.length) };
      }
      if (t - Date.parse(item.updated_at) < TIMING.stalePostingMs) return { type: "wait" };
      if (item.attempts >= MAX_PUBLISH_ATTEMPTS) return { type: "fail", note: "Posting kept failing, and the last attempt did not finish." };
      return { type: "publish" };
    }

    default:
      return { type: "wait" };
  }
}
