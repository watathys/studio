import type { ScheduleStore } from "../engine/schedule";
import { loadBrand, must, transition, type Db } from "./db";

export function scheduleStore(db: Db): ScheduleStore {
  return {
    loadBrand: (id) => loadBrand(db, id),

    async connectedPlatforms(brandId) {
      const links = must("load accounts", await db.from("brand_accounts").select("platform, social_account_id").eq("brand_id", brandId));
      if (links.length === 0) return [];
      const working = must("load accounts", await db.from("social_accounts").select("id").in("id", links.map((l) => l.social_account_id)).eq("status", "connected"));
      const ids = new Set(working.map((a) => a.id));
      return links.filter((l) => ids.has(l.social_account_id)).map((l) => l.platform);
    },

    async schedule(itemId, when, posts) {
      return must("schedule video", await db.rpc("schedule_brand_item", { p_item: itemId, p_when: when.toISOString(), p_posts: posts }));
    },

    async unschedule(itemId) {
      return must("take video off the calendar", await db.rpc("unschedule_brand_item", { p_item: itemId }));
    },

    async markPosted(itemId, at) {
      const posts = await db.from("brand_item_posts").select("id", { count: "exact", head: true }).eq("item_id", itemId);
      if (posts.error) throw new Error(`count posts: ${posts.error.message}`);
      if ((posts.count ?? 0) > 0) return false;
      return transition(db, itemId, "scheduled", { status: "posted", posted_at: at.toISOString(), note: null });
    },
  };
}
