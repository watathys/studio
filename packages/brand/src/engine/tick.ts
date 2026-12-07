import { MAX_PUBLISH_ATTEMPTS, type HookLetter } from "@lore/shared";
import { PublishError, type PublishAdapter } from "../publish/adapter";
import { nextAction, PUBLISHED_PREFIX, TIMING, type Action } from "./next-action";
import type { TickStore, WorkFacts } from "./store";

export type TickDeps = {
  store: TickStore;
  adapter: PublishAdapter;
  /** Starts the `final` task for one hook of a project. */
  startFinal(projectId: string, hook: HookLetter): Promise<void>;
  now?: () => Date;
  log?: (message: string, data?: Record<string, unknown>) => void;
};

export type TickSummary = {
  checked: number;
  started: number;
  finalized: number;
  posted: number;
  attention: number;
  failed: number;
  errors: { itemId: string; error: string }[];
};

/** Long enough for Instagram to download and process the video. */
const VIDEO_URL_TTL_S = 6 * 3600;

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * One pass over everything in flight. Safe to run as often as you like and from two places at once: every change is
 * a conditional update, so an item is moved by exactly one pass. One item failing never stops the others.
 */
export async function tick(deps: TickDeps): Promise<TickSummary> {
  const now = (deps.now ?? (() => new Date()))();
  const summary: TickSummary = { checked: 0, started: 0, finalized: 0, posted: 0, attention: 0, failed: 0, errors: [] };
  const work = await deps.store.listWork();

  for (const facts of work) {
    summary.checked++;
    try {
      await apply(deps, facts, nextAction(facts, now), now, summary);
    } catch (e) {
      deps.log?.("item failed", { itemId: facts.item.id, error: messageOf(e) });
      summary.errors.push({ itemId: facts.item.id, error: messageOf(e) });
    }
  }
  return summary;
}

async function apply(deps: TickDeps, facts: WorkFacts, action: Action, now: Date, summary: TickSummary): Promise<void> {
  const { store } = deps;
  const { item } = facts;

  switch (action.type) {
    case "wait":
      return;

    case "attention":
    case "fail": {
      const status = action.type === "fail" ? "failed" : "needs_attention";
      if (await store.transition(item.id, item.status, { status, note: action.note })) summary[action.type === "fail" ? "failed" : "attention"]++;
      return;
    }

    case "start_final": {
      if (!item.project_id || !item.chosen_hook) {
        await store.transition(item.id, "approved", { status: "needs_attention", note: "No hook was chosen for this video." });
        summary.attention++;
        return;
      }
      // Claim first, then start: two passes cannot both start the render.
      if (!(await store.transition(item.id, "approved", { status: "rendering", final_started_at: now.toISOString(), note: null }))) return;
      try {
        await deps.startFinal(item.project_id, item.chosen_hook);
        summary.started++;
      } catch (e) {
        await store.transition(item.id, "rendering", { status: "approved", final_started_at: null, note: `The final render could not be started: ${messageOf(e)}` });
        throw e;
      }
      return;
    }

    case "finalized": {
      const status = action.hold ? "needs_attention" : "scheduled";
      const moved = await store.transition(item.id, "rendering", {
        status,
        final_render_id: action.renderId,
        note: action.note,
        attempts: 0,
        publish_token: null,
      });
      if (moved) {
        summary.finalized++;
        if (action.hold) summary.attention++;
      }
      return;
    }

    case "finish_recording": {
      await record(deps, facts, action.externalId, now);
      summary.posted++;
      return;
    }

    case "publish": {
      const posted = await publish(deps, facts, now);
      if (posted === "posted") summary.posted++;
      else if (posted === "attention") summary.attention++;
      else if (posted === "failed") summary.failed++;
      return;
    }
  }
}

async function record(deps: TickDeps, facts: WorkFacts, externalId: string, now: Date): Promise<void> {
  const { item, brand } = facts;
  if (!item.final_render_id || !brand.social_account_id) {
    await deps.store.transition(item.id, "posting", { status: "needs_attention", note: `Posted (id ${externalId}) but we lost track of the video. Check the account.` });
    return;
  }
  await deps.store.recordPost({
    item,
    renderId: item.final_render_id,
    accountId: brand.social_account_id,
    externalId,
    isTrial: brand.post_trial,
    postedAt: now,
  });
}

async function publish(deps: TickDeps, facts: WorkFacts, now: Date): Promise<"posted" | "attention" | "failed" | "skipped"> {
  const { store, adapter } = deps;
  const { brand } = facts;
  const claimed = await store.claimPosting(facts.item.id, new Date(now.getTime() - TIMING.stalePostingMs));
  if (!claimed) return "skipped";

  const hold = async (status: "needs_attention" | "failed" | "scheduled", note: string, token: string | null) => {
    await store.transition(claimed.id, "posting", { status, note, publish_token: token });
    return status === "scheduled" ? ("skipped" as const) : status === "failed" ? ("failed" as const) : ("attention" as const);
  };

  if (!brand.social_account_id || !claimed.final_render_id) {
    return hold("needs_attention", "There is no Instagram account connected to post to.", claimed.publish_token);
  }
  const account = await store.loadAccount(brand.social_account_id);
  if (!account) return hold("needs_attention", "The Instagram account is not connected any more. Connect it again.", claimed.publish_token);

  let result;
  try {
    const videoUrl = await store.signedVideoUrl(claimed.final_render_id, VIDEO_URL_TTL_S);
    result = await adapter.publish({
      account,
      videoUrl,
      caption: claimed.caption,
      trial: brand.post_trial,
      idempotencyKey: claimed.id,
      resumeToken: claimed.publish_token ?? undefined,
    });
  } catch (e) {
    const err = e instanceof PublishError ? e : new PublishError(messageOf(e), { retryable: true });
    const token = err.resumeToken ?? claimed.publish_token;
    deps.log?.("publish failed", { itemId: claimed.id, error: err.message, retryable: err.retryable });
    if (err.needsReconnect) {
      await store.expireAccount(account.id);
      return hold("needs_attention", err.message, token);
    }
    if (!err.retryable) return hold("needs_attention", err.message, token);
    if (claimed.attempts >= MAX_PUBLISH_ATTEMPTS) return hold("failed", `Posting failed ${claimed.attempts} times. Last error: ${err.message}`, token);
    return hold("scheduled", `Will try again: ${err.message}`, token);
  }

  // It is on the platform. Write the id down first, so that nothing that happens next can lead to a second post.
  const marked = `${PUBLISHED_PREFIX}${result.externalId}`;
  let saved = false;
  for (let i = 0; i < 3 && !saved; i++) saved = await store.transition(claimed.id, "posting", { publish_token: marked }).catch(() => false);
  if (!saved) deps.log?.("POSTED BUT NOT RECORDED: write this down", { itemId: claimed.id, externalId: result.externalId });

  await record(deps, { ...facts, item: { ...claimed, publish_token: marked } }, result.externalId, now);
  return "posted";
}
