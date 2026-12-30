import { IDEAS_PER_BATCH } from "./schemas/brand";

type Idea = { slot: number; created_at: string };

/**
 * The ideas to decide on now and the ones left over from before. Now: what is left of the newest batch, the best idea
 * first, as it was written. Ideas of one batch are saved in one go, so they have the same time.
 */
export function splitIdeas<T extends Idea>(ideas: readonly T[]): { now: T[]; earlier: T[] } {
  const sorted = [...ideas].sort((a, b) => b.created_at.localeCompare(a.created_at) || a.slot - b.slot);
  const now = sorted.filter((i) => i.created_at === sorted[0]?.created_at).slice(0, IDEAS_PER_BATCH);
  return { now, earlier: sorted.slice(now.length) };
}
