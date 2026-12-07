import type { GroupStats, PostStats, ReportStats } from "@lore/shared";
import type { MonthPost } from "../engine/store";

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const gained = (end: number | undefined, before: number | undefined) => Math.max(0, (end ?? 0) - (before ?? 0));

/** One post's numbers for the month: what it gained between the snapshot before the month and the last one in it. */
export function monthlyPost(p: MonthPost): PostStats {
  return {
    item_id: p.item_id,
    title: p.title,
    kind: p.kind,
    pillar: p.pillar,
    hook_spoken: p.hook_spoken,
    hook_formula: p.hook_formula,
    posted_at: p.posted_at,
    views: gained(p.end?.views, p.before?.views),
    likes: gained(p.end?.likes, p.before?.likes),
    shares: gained(p.end?.shares, p.before?.shares),
    saves: gained(p.end?.saves, p.before?.saves),
    comments: gained(p.end?.comments, p.before?.comments),
  };
}

function group(posts: readonly PostStats[], key: (p: PostStats) => string): GroupStats[] {
  const map = new Map<string, PostStats[]>();
  for (const p of posts) map.set(key(p), [...(map.get(key(p)) ?? []), p]);
  return [...map.entries()]
    .map(([k, ps]) => {
      const views = sum(ps.map((p) => p.views));
      return { key: k, posts: ps.length, views, avg_views: Math.round(views / ps.length) };
    })
    .sort((a, b) => b.avg_views - a.avg_views || a.key.localeCompare(b.key));
}

/**
 * Every number in the monthly report, computed here from the stored snapshots. The model reads these; it never makes
 * them. Dry-run posts are counted on their own and left out of every other number.
 */
export function computeReportStats(input: {
  period: string;
  planned: number;
  posts: readonly MonthPost[];
  followers: { start: number | null; end: number | null };
}): ReportStats {
  const real = input.posts.filter((p) => !p.isDryRun);
  const posts = real.map(monthlyPost);
  const ranked = [...posts].sort((a, b) => b.views - a.views || a.posted_at.localeCompare(b.posted_at));
  const top = ranked.slice(0, 5);
  const worst = ranked
    .slice(5)
    .reverse()
    .slice(0, 3);

  return {
    period: input.period,
    planned: input.planned,
    posted: posts.length,
    dry_run_posts: input.posts.length - real.length,
    views: sum(posts.map((p) => p.views)),
    likes: sum(posts.map((p) => p.likes)),
    shares: sum(posts.map((p) => p.shares)),
    saves: sum(posts.map((p) => p.saves)),
    comments: sum(posts.map((p) => p.comments)),
    followers_start: input.followers.start,
    followers_end: input.followers.end,
    top_posts: top,
    worst_posts: worst,
    by_kind: group(posts, (p) => p.kind),
    by_pillar: group(posts, (p) => String(p.pillar)),
    by_hook_formula: group(posts, (p) => p.hook_formula ?? "unknown"),
  };
}
