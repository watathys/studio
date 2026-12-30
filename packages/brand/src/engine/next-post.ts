import { MAX_PUBLISH_ATTEMPTS } from "@lore/shared";
import type { PostFacts } from "./store";

const MIN = 60_000;
const HOUR = 60 * MIN;

export const POST_TIMING = {
  /** A post claimed this long ago with no result means the run that held it died. */
  staleMs: 15 * MIN,
  /** Between attempts at posting. */
  retryDelayMs: 10 * MIN,
  /** Overdue by more than this and it is not posted on its own: a person decides. */
  missedAfterMs: 48 * HOUR,
} as const;

/** Marks that the post exists on the platform, stored in `publish_token` ahead of the post row. */
export const PUBLISHED_PREFIX = "published:";

export type PostAction =
  | { type: "wait" }
  | { type: "publish" }
  | { type: "attention"; note: string }
  | { type: "fail"; note: string }
  /** The platform has the post (we saved its id) but we never wrote it down. Write it down; do not post again. */
  | { type: "finish_recording"; externalId: string };

/** What to do next with one post of one scheduled video. Pure, like `nextAction`. */
export function nextPostAction({ post, item }: PostFacts, now: Date): PostAction {
  const t = now.getTime();
  const quietFor = t - Date.parse(post.updated_at);

  if ((post.status === "posting" || post.status === "scheduled") && post.publish_token?.startsWith(PUBLISHED_PREFIX)) {
    return { type: "finish_recording", externalId: post.publish_token.slice(PUBLISHED_PREFIX.length) };
  }

  if (post.status === "posting") {
    if (quietFor < POST_TIMING.staleMs) return { type: "wait" };
    if (post.attempts >= MAX_PUBLISH_ATTEMPTS) return { type: "fail", note: "Posting kept failing, and the last try did not finish. Check the account before you post it again." };
    return { type: "publish" };
  }

  if (post.status !== "scheduled" || item.status !== "scheduled" || !item.scheduled_for) return { type: "wait" };
  const late = t - Date.parse(item.scheduled_for);
  if (late < 0) return { type: "wait" };
  if (late > POST_TIMING.missedAfterMs) return { type: "attention", note: "This missed its time by more than two days. Pick a new day, or post it now." };
  if (post.attempts > 0 && quietFor < POST_TIMING.retryDelayMs) return { type: "wait" };
  return { type: "publish" };
}
