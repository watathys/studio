import type { FindsStore } from "../engine/finds";
import { must, type Db } from "./db";

/** As many as Claude gets to choose from. */
const AT_MOST = 15;
/** Room in the columns of `brand_finds`. */
const MAX_ABOUT = 500;
const MAX_QUOTE = 1000;

export function findsStore(db: Db): FindsStore {
  return {
    async newestFind(brandId) {
      const r = await db.from("brand_finds").select("created_at").eq("brand_id", brandId).order("created_at", { ascending: false }).limit(1).maybeSingle();
      const row = must("load newest find", r);
      return row ? new Date(row.created_at) : null;
    },

    async listFinds(brandId, now) {
      const r = await db.from("brand_finds").select("id, about, quote").eq("brand_id", brandId).is("used_at", null).gt("keep_until", now.toISOString()).order("created_at", { ascending: false }).limit(AT_MOST);
      return must("list finds", r);
    },

    async saveFinds(brandId, finds) {
      if (finds.length === 0) return 0;
      const rows = finds.map((f) => ({ brand_id: brandId, about: f.about.slice(0, MAX_ABOUT), quote: f.quote.slice(0, MAX_QUOTE), url: f.url, keep_until: f.keepUntil.toISOString() }));
      const r = await db.from("brand_finds").upsert(rows, { onConflict: "brand_id,url,quote", ignoreDuplicates: true }).select("id");
      return must("save finds", r).length;
    },

    async markFindsUsed(ids, now) {
      must("mark finds as used", await db.from("brand_finds").update({ used_at: now.toISOString() }).in("id", [...ids]).select("id"));
    },
  };
}
