import type { MetricsStore } from "../engine/store";
import { loadAccount, type RefreshTokens } from "./account-tokens";
import { expireAccount, must, type Db } from "./db";

export function metricsStore(db: Db, refresh?: RefreshTokens): MetricsStore {
  return {
    async listPostsToSync(since) {
      const rows = must(
        "list posts to sync",
        await db
          .from("posts")
          .select("id, external_id, social_account_id, social_accounts!inner(status)")
          .eq("social_accounts.status", "connected")
          .gte("posted_at", since.toISOString())
          .not("social_account_id", "is", null),
      );
      return rows.flatMap((p) => (p.social_account_id ? [{ postId: p.id, externalId: p.external_id, accountId: p.social_account_id }] : []));
    },

    async listAccounts() {
      const rows = must("list accounts", await db.from("brand_accounts").select("social_account_id"));
      return [...new Set(rows.map((b) => b.social_account_id))];
    },

    loadAccount: (id) => loadAccount(db, id, refresh),
    expireAccount: (id) => expireAccount(db, id),

    async saveMetrics(postId, date, t) {
      must(
        "save metrics",
        await db.from("post_metrics_daily").upsert({ post_id: postId, date, views: t.views, likes: t.likes, comments: t.comments, shares: t.shares, saves: t.saves }, { onConflict: "post_id,date" }).select("post_id"),
      );
    },

    async saveFollowers(accountId, date, followers) {
      must("save followers", await db.from("social_account_daily").upsert({ social_account_id: accountId, date, followers }, { onConflict: "social_account_id,date" }).select("date"));
    },
  };
}
