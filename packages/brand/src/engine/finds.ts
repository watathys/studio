import type { Heard } from "@lore/ai";
import { BrandError } from "./errors";
import type { ResearchDeps } from "./script";
import type { IdeaStore } from "./store";

/** People's complaints go stale. After this many days a find is not used any more. */
const KEEP_DAYS = 180;
/** A list younger than this is still good enough. */
const FRESH_DAYS = 30;
const DAY_MS = 86_400_000;

/** Something the research team saved for later ideas. The founder never sees the list. */
export type Find = Heard & { id: string };
export type NewFind = Heard & { url: string; keepUntil: Date };

/** The hidden list of finds. */
export interface FindsStore {
  /** When this brand's newest find was saved. Null when there is none. */
  newestFind(brandId: string): Promise<Date | null>;
  /** Not used yet and not too old, newest first. */
  listFinds(brandId: string, now: Date): Promise<Find[]>;
  saveFinds(brandId: string, finds: readonly NewFind[]): Promise<number>;
  markFindsUsed(ids: readonly string[], now: Date): Promise<void>;
}

export type FindsDeps = {
  store: Pick<IdeaStore, "loadBrand" | "loadApprovedBrief">;
  finds: FindsStore;
  team: ResearchDeps["team"];
  now?: () => Date;
};

/** Has the research team look for what the brand's audience complains about, and saves it for later. Does nothing while the list is fresh. */
export async function collectFinds({ store, finds, team, now = () => new Date() }: FindsDeps, brandId: string): Promise<{ saved: number; skipped: boolean }> {
  const brand = await store.loadBrand(brandId);
  const brief = await store.loadApprovedBrief(brand.id);
  if (!brief) throw new BrandError("Approve the Brand Brief first.");
  const at = now();
  const newest = await finds.newestFind(brand.id);
  if (newest && at.getTime() - newest.getTime() < FRESH_DAYS * DAY_MS) return { saved: 0, skipped: true };
  const complaints = await team(brand.name).complaints({ brief: brief.body, today: at.toISOString().slice(0, 10) });
  const keepUntil = new Date(at.getTime() + KEEP_DAYS * DAY_MS);
  return { saved: await finds.saveFinds(brand.id, complaints.map(({ about, quote, url }) => ({ about, quote, url, keepUntil }))), skipped: false };
}
