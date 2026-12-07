import type { ReportStats } from "@lore/shared";
import { isDryRunId } from "../publish/adapter";
import type { MonthPost, ReportStore } from "../engine/store";
import { loadApprovedBrief, loadBrand, must, type Db } from "./db";

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** First day of the month after `month` (`YYYY-MM-01`), as a UTC instant. */
export function monthEnd(month: string): number {
  const d = new Date(`${month}T00:00:00Z`);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

type Totals = { views: number; likes: number; shares: number; saves: number; comments: number };
const totalsOf = (r: { views: number; likes: number; shares: number; saves: number; comments: number }): Totals => ({
  views: Number(r.views),
  likes: Number(r.likes),
  shares: Number(r.shares),
  saves: Number(r.saves),
  comments: Number(r.comments),
});

export function reportStore(db: Db): ReportStore {
  return {
    loadBrand: (id) => loadBrand(db, id),
    loadApprovedBrief: (id) => loadApprovedBrief(db, id),

    async loadMonth(brandId, month) {
      const start = Date.parse(`${month}T00:00:00Z`);
      const end = monthEnd(month);
      const lastDay = day(end - 86_400_000);

      const [planned, posted] = await Promise.all([
        db
          .from("brand_items")
          .select("id", { count: "exact", head: true })
          .eq("brand_id", brandId)
          .neq("status", "skipped")
          .gte("scheduled_for", new Date(start).toISOString())
          .lt("scheduled_for", new Date(end).toISOString()),
        db.from("brand_items").select("id, title, kind, pillar, hook_spoken, hook_formula, post_id").eq("brand_id", brandId).not("post_id", "is", null),
      ]);
      if (planned.error) throw new Error(`count planned: ${planned.error.message}`);
      const items = must("load posted items", posted);
      const postIds = items.flatMap((i) => (i.post_id ? [i.post_id] : []));
      if (!postIds.length) return { planned: planned.count ?? 0, posts: [] };

      const [posts, metrics] = await Promise.all([
        db.from("posts").select("id, external_id, posted_at").in("id", postIds).gte("posted_at", new Date(start).toISOString()).lt("posted_at", new Date(end).toISOString()),
        db.from("post_metrics_daily").select("post_id, date, views, likes, shares, saves, comments").in("post_id", postIds).order("date"),
      ]);
      const postById = new Map(must("load posts", posts).map((p) => [p.id, p]));
      const snaps = must("load metrics", metrics);

      const out: MonthPost[] = [];
      for (const item of items) {
        const post = item.post_id ? postById.get(item.post_id) : undefined;
        if (!post) continue; // posted in another month
        const mine = snaps.filter((s) => s.post_id === post.id); // oldest first
        const endRow = [...mine].reverse().find((s) => s.date <= lastDay);
        const beforeRow = [...mine].reverse().find((s) => s.date < month);
        out.push({
          item_id: item.id,
          title: item.title,
          kind: item.kind,
          pillar: item.pillar,
          hook_spoken: item.hook_spoken,
          hook_formula: item.hook_formula,
          posted_at: post.posted_at,
          end: endRow ? totalsOf(endRow) : null,
          before: beforeRow ? totalsOf(beforeRow) : null,
          isDryRun: isDryRunId(post.external_id),
        });
      }
      return { planned: planned.count ?? 0, posts: out };
    },

    async followerRange(accountId, month) {
      if (!accountId) return { start: null, end: null };
      const last = day(monthEnd(month) - 86_400_000);
      const rows = must(
        "load followers",
        await db.from("social_account_daily").select("date, followers").eq("social_account_id", accountId).gte("date", month).lte("date", last).order("date"),
      );
      return { start: rows.length ? Number(rows[0]!.followers) : null, end: rows.length ? Number(rows[rows.length - 1]!.followers) : null };
    },

    async saveReport(brandId, month, stats: ReportStats, narrative) {
      must(
        "save report",
        await db
          .from("brand_reports")
          .upsert({ brand_id: brandId, period: month, stats: stats as never, narrative: (narrative ?? null) as never }, { onConflict: "brand_id,period" })
          .select("id"),
      );
    },
  };
}
