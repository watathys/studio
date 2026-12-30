import { must, type Db } from "./db";

type Waiting = { brand_id: string; updated_at: string };
type ScriptRun = { status: string; created_at: string };

/**
 * Whether this approved idea needs a new run to be written: no run is going, and the last one cannot have been about it
 * or ended well without getting to it. After a run that failed as a whole, the founder decides (it would only fail again).
 */
export function isWaiting(item: Waiting, lastRun: ScriptRun | undefined): boolean {
  if (!lastRun) return true;
  if (lastRun.status === "queued" || lastRun.status === "running") return false;
  return lastRun.status === "succeeded" || Date.parse(lastRun.created_at) < Date.parse(item.updated_at);
}

/** Brands with approved ideas that nobody is writing: approved while a run was ending, or left over from a long one. */
export async function brandsToWrite(db: Db): Promise<{ brandId: string; actor: string }[]> {
  const items = must("list approved ideas", await db.from("brand_items").select("brand_id, updated_at").eq("status", "scripting").is("note", null));
  const ids = [...new Set(items.map((i) => i.brand_id))];
  if (ids.length === 0) return [];
  const [brands, runs] = await Promise.all([
    db.from("brands").select("id, created_by").in("id", ids),
    Promise.all(ids.map(async (id) => [id, must("load last run", await db.from("brand_jobs").select("status, created_at").eq("brand_id", id).eq("kind", "week").order("created_at", { ascending: false }).limit(1))[0]] as const)),
  ]);
  const lastRun = new Map(runs);
  const waiting = new Set(items.filter((i) => isWaiting(i, lastRun.get(i.brand_id))).map((i) => i.brand_id));
  return must("load brands", brands).flatMap((b) => (waiting.has(b.id) && b.created_by ? [{ brandId: b.id, actor: b.created_by }] : []));
}
