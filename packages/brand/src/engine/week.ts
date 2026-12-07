import type { BrandItem } from "@lore/shared";
import { SourceError } from "../net/public-fetch";
import type { BrandAi } from "./ai";
import { draftItem, needsFounderNote } from "./draft-item";
import type { WeekStore } from "./store";

const DAY = 24 * 3600_000;

export type WeekDeps = {
  store: WeekStore;
  ai: BrandAi;
  now?: () => Date;
  log?: (message: string, data?: Record<string, unknown>) => void;
};

export type WeekResult = {
  /** Items now waiting in the approval queue. */
  made: string[];
  /** Items left alone, and why (build-in-public clips waiting for the founder's note). */
  skipped: { itemId: string; reason: string }[];
  /** Items that went wrong. They stay on the calendar; Make this week tries them again. */
  failed: { itemId: string; error: string }[];
};

/** A message safe to put in front of the founder. */
export class BrandError extends Error {
  override name = "BrandError";
}

const GENERIC = "Something went wrong on our side. Try again in a minute; if it keeps happening, tell us.";

/** What the founder sees for an error: our own messages as they are, anything else as a plain sentence. */
export function founderMessage(e: unknown): string {
  return e instanceof BrandError || e instanceof SourceError ? e.message.slice(0, 500) : GENERIC;
}

/**
 * "Make this week": a project for every calendar item due in the next seven days (or the ones named), written in the
 * brand's brief and the brand's style, and left in the approval queue. One failing item does not stop the others.
 */
export async function makeWeek(
  deps: WeekDeps,
  input: { brandId: string; actor: string; itemIds?: readonly string[]; days?: number },
): Promise<WeekResult> {
  const { store, ai } = deps;
  const now = (deps.now ?? (() => new Date()))();
  const brand = await store.loadBrand(input.brandId);
  const brief = await store.loadApprovedBrief(brand.id);
  if (!brief) throw new BrandError("Approve the Brand Brief first. Nothing is written before you have.");
  if (!brand.style_version_id) throw new BrandError("Pick a style for this brand first (Settings).");

  const items: BrandItem[] = input.itemIds
    ? (await store.loadItems(brand.id, input.itemIds)).filter((i) => i.status === "idea")
    : await store.listIdeasDueBefore(brand.id, new Date(now.getTime() + (input.days ?? 7) * DAY));
  const style = await store.styleInfo(brand.style_version_id);
  const ctx = { store, ai, brand, brief, style, actor: input.actor };

  const result: WeekResult = { made: [], skipped: [], failed: [] };
  for (const item of items) {
    if (needsFounderNote(item)) {
      result.skipped.push({ itemId: item.id, reason: "Tell us what happened this week, then make this one." });
      continue;
    }
    try {
      await draftItem(ctx, item);
      result.made.push(item.id);
    } catch (e) {
      const error = founderMessage(e);
      deps.log?.("could not make item", { itemId: item.id, error: e instanceof Error ? e.message : String(e) });
      result.failed.push({ itemId: item.id, error });
      // Keep what went wrong where the founder can see it.
      await store.transition(item.id, "idea", { note: `Could not write this one yet: ${error}`.slice(0, 900) }).catch(() => false);
    }
  }
  return result;
}

/** Writes an item in review again, from scratch, in the same brief. For "try again" in the queue. */
export async function rewriteItem(deps: WeekDeps, input: { brandId: string; itemId: string; actor: string }): Promise<void> {
  const { store, ai } = deps;
  const brand = await store.loadBrand(input.brandId);
  const brief = await store.loadApprovedBrief(brand.id);
  if (!brief) throw new BrandError("Approve the Brand Brief first.");
  const [item] = await store.loadItems(brand.id, [input.itemId]);
  if (!item || item.status !== "in_review") throw new BrandError("This one is not waiting for review any more.");
  const style = await store.styleInfo(brand.style_version_id);
  await draftItem({ store, ai, brand, brief, style, actor: input.actor }, item, { rewrite: true });
}
