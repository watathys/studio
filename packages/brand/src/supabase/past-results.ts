import { CONTENT_KIND_LABELS, RESULT_LIMITS, VideoResultsSchema, type VideoResults } from "@lore/shared";
import { must, type Db } from "./db";
import { loadItemPosts, sumTotals } from "./item-posts";

const DAY_MS = 86_400_000;
/** The most rows Supabase returns at once. */
const PAGE_ROWS = 1000;

/**
 * The newest row of every post. `loadPage` gives rows newest first, a page at a time: every post has one for each day,
 * so an old post's last row can be many pages back.
 */
export async function newestPerPost<R extends { post_id: string }>(postIds: readonly string[], loadPage: (from: number, to: number) => Promise<readonly R[]>, pageRows = PAGE_ROWS): Promise<Map<string, R>> {
  const wanted = new Set(postIds);
  let found = new Map<string, R>();
  for (let from = 0; found.size < wanted.size; from += pageRows) {
    const page = await loadPage(from, from + pageRows - 1);
    // Reversed, so the newest of a post is the one that stays; an earlier page always wins.
    found = new Map([...[...page].reverse().map((r) => [r.post_id, r] as const), ...found]);
    if (page.length < pageRows) break;
  }
  return found;
}

/** How the brand's own posts did so far, over every platform. Null before there are any with numbers. */
async function ownResults(db: Db, brandId: string, now: Date): Promise<VideoResults | null> {
  const items = must("load posted items", await db.from("brand_items").select("id, title, kind, hook_spoken").eq("brand_id", brandId).not("post_id", "is", null).order("posted_at", { ascending: false }).limit(RESULT_LIMITS.videos));
  if (items.length === 0) return null;
  const posts = (await loadItemPosts(db, items.map((i) => i.id))).filter((p) => !p.isDryRun);
  const ids = posts.map((p) => p.id);
  if (ids.length === 0) return null;
  // Each row holds the totals so far.
  const totals = await newestPerPost(ids, async (from, to) =>
    must("load metrics", await db.from("post_metrics_daily").select("post_id, date, views, likes, shares, saves, comments").in("post_id", ids).order("date", { ascending: false }).order("post_id").range(from, to)),
  );
  const videos = items.flatMap((item) => {
    const mine = posts.filter((p) => p.itemId === item.id);
    const total = sumTotals(mine.flatMap((p) => totals.get(p.id) ?? []));
    if (!total) return [];
    const firstPosted = Math.min(...mine.map((p) => Date.parse(p.postedAt)));
    return [{
      title: item.title,
      topic: CONTENT_KIND_LABELS[item.kind],
      daysLive: Math.max(0, Math.floor((now.getTime() - firstPosted) / DAY_MS)),
      ...total,
      ...(item.hook_spoken ? { note: `hook: "${item.hook_spoken}"` } : {}),
    }];
  });
  return videos.length > 0 ? { channel: "This client's own accounts.", videos } : null;
}

/** The results file the founder gave. */
async function resultsFile(db: Db, brandId: string): Promise<VideoResults | null> {
  const row = must("load results file", await db.from("brands").select("past_results").eq("id", brandId).maybeSingle());
  return VideoResultsSchema.safeParse(row?.past_results).data ?? null;
}

export const loadPastResults = async (db: Db, brandId: string, now: Date): Promise<VideoResults | null> =>
  (await ownResults(db, brandId, now)) ?? (await resultsFile(db, brandId));
