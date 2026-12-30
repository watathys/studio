import { isDryRunId } from "../publish/adapter";
import { must, type Db } from "./db";

export type Totals = { views: number; likes: number; shares: number; saves: number; comments: number };

/** A post that is out, and the video it is of. */
export type ItemPostOut = { id: string; itemId: string; postedAt: string; isDryRun: boolean };

/** Every post these videos have, one per platform. */
export async function loadItemPosts(db: Db, itemIds: readonly string[]): Promise<ItemPostOut[]> {
  if (itemIds.length === 0) return [];
  const links = must("load item posts", await db.from("brand_item_posts").select("item_id, post_id").in("item_id", [...itemIds]).not("post_id", "is", null));
  const itemOf = new Map(links.flatMap((l) => (l.post_id ? [[l.post_id, l.item_id] as const] : [])));
  if (itemOf.size === 0) return [];
  const posts = must("load posts", await db.from("posts").select("id, external_id, posted_at").in("id", [...itemOf.keys()]));
  return posts.map((p) => ({ id: p.id, itemId: itemOf.get(p.id)!, postedAt: p.posted_at, isDryRun: isDryRunId(p.external_id) }));
}

/** One video's numbers over all its platforms. Null when none has numbers yet. */
export function sumTotals(rows: readonly Totals[]): Totals | null {
  if (rows.length === 0) return null;
  const sum = (key: keyof Totals) => rows.reduce((n, r) => n + Number(r[key]), 0);
  return { views: sum("views"), likes: sum("likes"), shares: sum("shares"), saves: sum("saves"), comments: sum("comments") };
}
