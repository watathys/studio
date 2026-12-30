import { MAX_PUBLISH_ATTEMPTS, PLATFORM_LABELS, PostOptionsSchema, type ItemPost, type Platform } from "@lore/shared";
import { PublishError, type PublishAdapter, type PublishResult } from "../publish/adapter";
import { nextPostAction, POST_TIMING, PUBLISHED_PREFIX } from "./next-post";
import type { PostFacts, PostStore } from "./store";

export type PostDeps = {
  store: PostStore;
  adapterFor(platform: Platform): PublishAdapter;
  now?: () => Date;
  log?: (message: string, data?: Record<string, unknown>) => void;
};

export type PostSummary = { checked: number; posted: number; attention: number; failed: number; errors: { postId: string; error: string }[] };
type PostOutcome = "posted" | "attention" | "failed" | "waiting";

/** Long enough for a platform to download and process the video. */
const VIDEO_URL_TTL_S = 6 * 3600;
const SAVE_TRIES = 3;

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * One pass over every post that is due. Safe to run as often as you like and from two places at once: a post is taken
 * by exactly one pass. One platform failing never stops the others.
 */
export async function postDue(deps: PostDeps): Promise<PostSummary> {
  const now = (deps.now ?? (() => new Date()))();
  const posts = await deps.store.listPosts();
  const outcomes: PostOutcome[] = [];
  const errors: PostSummary["errors"] = [];
  for (const facts of posts) {
    try {
      outcomes.push(await apply(deps, facts, now));
    } catch (e) {
      deps.log?.("post failed", { postId: facts.post.id, error: messageOf(e) });
      errors.push({ postId: facts.post.id, error: messageOf(e) });
    }
  }
  const count = (wanted: PostOutcome) => outcomes.filter((o) => o === wanted).length;
  return { checked: posts.length, posted: count("posted"), attention: count("attention"), failed: count("failed"), errors };
}

async function apply(deps: PostDeps, facts: PostFacts, now: Date): Promise<PostOutcome> {
  const action = nextPostAction(facts, now);
  switch (action.type) {
    case "wait":
      return "waiting";
    case "attention":
      return (await deps.store.changePost(facts.post.id, facts.post.status, { status: "needs_attention", note: action.note })) ? "attention" : "waiting";
    case "fail":
      return (await deps.store.changePost(facts.post.id, facts.post.status, { status: "failed", note: action.note })) ? "failed" : "waiting";
    case "finish_recording":
      return record(deps, facts, action.externalId, now);
    case "publish":
      return publish(deps, facts, now);
  }
}

async function record(deps: PostDeps, { post, item, trial }: PostFacts, externalId: string, now: Date): Promise<PostOutcome> {
  if (!item.final_render_id) {
    await deps.store.changePost(post.id, "posting", { status: "needs_attention", note: `Posted (id ${externalId}), but we lost track of the video. Check the account.` });
    return "attention";
  }
  await deps.store.recordPost({ postId: post.id, renderId: item.final_render_id, externalId, isTrial: post.platform === "instagram" && trial, postedAt: now });
  return "posted";
}

async function publish(deps: PostDeps, facts: PostFacts, now: Date): Promise<PostOutcome> {
  const { store } = deps;
  const { item, trial } = facts;
  const claimed = await store.claimPost(facts.post.id, new Date(now.getTime() - POST_TIMING.staleMs));
  if (!claimed) return "waiting";

  const name = PLATFORM_LABELS[claimed.platform];
  const account = claimed.social_account_id ? await store.loadAccount(claimed.social_account_id) : null;
  if (!account || !item.final_render_id) {
    const note = account ? "The finished video is gone, so there is nothing to post." : `${name} is not connected any more. Connect it again, then post.`;
    await store.changePost(claimed.id, "posting", { status: "needs_attention", note }, claimed.attempts);
    return "attention";
  }

  let progress = claimed.publish_token;
  let result: PublishResult;
  try {
    result = await deps.adapterFor(claimed.platform).publish({
      account,
      videoUrl: await store.signedVideoUrl(item.final_render_id, VIDEO_URL_TTL_S),
      title: item.title,
      caption: item.caption,
      trial: claimed.platform === "instagram" && trial,
      options: PostOptionsSchema.parse(claimed.options),
      idempotencyKey: claimed.id,
      resumeToken: claimed.publish_token ?? undefined,
      saveProgress: async (token) => {
        progress = token;
        if (!(await store.changePost(claimed.id, "posting", { publish_token: token }, claimed.attempts))) throw new PublishError("Another run is posting this.", { retryable: true });
      },
    });
  } catch (e) {
    return holdBack(deps, { ...claimed, publish_token: progress }, e);
  }

  // It is on the platform. Write the id down first, so that nothing that happens next can lead to a second post.
  const marked = `${PUBLISHED_PREFIX}${result.externalId}`;
  let saved = false;
  for (let i = 0; i < SAVE_TRIES && !saved; i++) saved = await store.changePost(claimed.id, "posting", { publish_token: marked }).catch(() => false);
  if (!saved) deps.log?.("POSTED BUT NOT RECORDED: write this down", { postId: claimed.id, externalId: result.externalId });
  return record(deps, { ...facts, post: { ...claimed, publish_token: marked } }, result.externalId, now);
}

/** Posting did not work: try again later, or stop and say what a person has to do. */
async function holdBack({ store, log }: PostDeps, post: ItemPost, e: unknown): Promise<PostOutcome> {
  const err = e instanceof PublishError ? e : new PublishError(messageOf(e), { retryable: true });
  const token = err.resumeToken ?? post.publish_token;
  log?.("publish failed", { postId: post.id, platform: post.platform, error: err.message, retryable: err.retryable });
  if (err.needsReconnect && post.social_account_id) await store.expireAccount(post.social_account_id);
  if (err.needsReconnect || !err.retryable) {
    await store.changePost(post.id, "posting", { status: "needs_attention", note: err.message, publish_token: token }, post.attempts);
    return "attention";
  }
  if (post.attempts >= MAX_PUBLISH_ATTEMPTS) {
    await store.changePost(post.id, "posting", { status: "failed", note: `Posting failed ${post.attempts} times. Last reason: ${err.message}`, publish_token: token }, post.attempts);
    return "failed";
  }
  await store.changePost(post.id, "posting", { status: "scheduled", note: `Will try again: ${err.message}`, publish_token: token }, post.attempts);
  return "waiting";
}
