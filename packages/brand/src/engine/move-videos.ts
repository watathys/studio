import { nextAction, type VideoAction } from "./next-action";
import type { VideoFacts, MoveStore } from "./store";

export type MoveDeps = { store: MoveStore; now?: () => Date; log?: (message: string, data?: Record<string, unknown>) => void };

export type MoveSummary = { checked: number; ready: number; finished: number; failed: number; errors: { itemId: string; error: string }[] };

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * One pass over every video being made: finished drafts go to Review, finished finals to the Calendar. Runs when a
 * draft or a final ends, and every few minutes in case one ended without saying so. Safe to run twice at once: every
 * change is a conditional update, so a video is moved by exactly one pass. One failing never stops the others.
 */
export async function moveVideos(deps: MoveDeps): Promise<MoveSummary> {
  const now = (deps.now ?? (() => new Date()))();
  const videos = await deps.store.listVideosInWork();
  const errors: MoveSummary["errors"] = [];
  const done: VideoAction["type"][] = [];
  for (const facts of videos) {
    const action = nextAction(facts, now);
    try {
      if (await apply(deps.store, facts, action)) done.push(action.type);
    } catch (e) {
      deps.log?.("could not move a video", { itemId: facts.item.id, error: messageOf(e) });
      errors.push({ itemId: facts.item.id, error: messageOf(e) });
    }
  }
  const count = (...types: VideoAction["type"][]) => done.filter((t) => types.includes(t)).length;
  return { checked: videos.length, ready: count("draft_ready"), finished: count("finished"), failed: count("draft_failed", "final_failed"), errors };
}

async function apply(store: MoveStore, { item }: VideoFacts, action: VideoAction): Promise<boolean> {
  switch (action.type) {
    case "wait":
      return false;
    case "draft_ready":
      return store.transition(item.id, "approved", { status: "draft_ready", note: null });
    case "draft_failed":
      return store.transition(item.id, "approved", { status: "failed", note: action.note });
    case "finished":
      return store.transition(item.id, "rendering", { status: "finished", final_render_id: action.renderId, note: action.note });
    case "final_failed":
      return store.transition(item.id, "rendering", { status: "draft_ready", final_started_at: null, note: `${action.note} Your video is still here: try the final again.` });
  }
}
