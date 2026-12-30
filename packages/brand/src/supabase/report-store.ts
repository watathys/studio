import type { ReportStats } from "@lore/shared";
import type { MonthPost, ReportStore } from "../engine/store";
import { loadApprovedBrief, loadBrand, must, type Db } from "./db";
import { loadItemPosts, sumTotals } from "./item-posts";

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** First day of the month after `month` (`YYYY-MM-01`), as a UTC instant. */
export function monthEnd(month: string): number {
  const d = new Date(`${month}T00:00:00Z`);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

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
        db.from("brand_items").select("id, title, kind, pillar, hook_spoken, hook_formula").eq("brand_id", brandId).not("post_id", "is", null),
      ]);
      if (planned.error) throw new Error(`count planned: ${planned.error.message}`);
      const items = must("load posted items", posted);
      const inMonth = (await loadItemPosts(db, items.map((i) => i.id))).filter((p) => Date.parse(p.postedAt) >= start && Date.parse(p.postedAt) < end);
      if (!inMonth.length) return { planned: planned.count ?? 0, posts: [] };

      const metrics = await db.from("post_metrics_daily").select("post_id, date, views, likes, shares, saves, comments").in("post_id", inMonth.map((p) => p.id)).lte("date", lastDay).order("date", { ascending: false });
      const snaps = must("load metrics", metrics); // newest first
      const newest = (postId: string, before = "9999") => snaps.find((s) => s.post_id === postId && s.date < before) ?? [];

      return {
        planned: planned.count ?? 0,
        posts: items.flatMap(({ id, ...item }): MonthPost[] => {
          const mine = inMonth.filter((p) => p.itemId === id);
          if (mine.length === 0) return [];
          const real = mine.filter((p) => !p.isDryRun);
          return [{
            item_id: id,
            ...item,
            posted_at: mine.map((p) => p.postedAt).sort()[0]!,
            end: sumTotals(real.flatMap((p) => newest(p.id))),
            before: sumTotals(real.flatMap((p) => newest(p.id, month))),
            isDryRun: real.length === 0,
          }];
        }),
      };
    },

    async followerRange(brandId, month) {
      const last = day(monthEnd(month) - 86_400_000);
      const accounts = must("load accounts", await db.from("brand_accounts").select("social_account_id").eq("brand_id", brandId)).map((a) => a.social_account_id);
      if (accounts.length === 0) return { start: null, end: null };
      const rows = must(
        "load followers",
        await db.from("social_account_daily").select("social_account_id, date, followers").in("social_account_id", accounts).gte("date", month).lte("date", last).order("date"),
      );
      const mine = accounts.map((id) => rows.filter((r) => r.social_account_id === id)).filter((r) => r.length > 0);
      if (mine.length === 0) return { start: null, end: null };
      const total = (pick: (r: typeof rows) => (typeof rows)[number]) => mine.reduce((n, r) => n + Number(pick(r).followers), 0);
      return { start: total((r) => r[0]!), end: total((r) => r.at(-1)!) };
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
