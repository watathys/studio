import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@lore/shared";
import type { StylesDb } from "./register";

const must = <T>(what: string, r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
};

/** StylesDb over Supabase. Needs the service-role client: Lore Studio's own styles have no creator, so RLS refuses them. */
export function supabaseStylesDb(db: SupabaseClient<Database>): StylesDb {
  return {
    async findStyle(slug) {
      return must("find style", await db.from("styles").select("id, creator_id, status").eq("slug", slug).maybeSingle());
    },
    async createStyle(s) {
      const row = must("add style", await db.from("styles").insert({ slug: s.slug, name: s.name, kind: s.kind, status: "live", creator_id: null }).select("id").single());
      if (!row) throw new Error("add style: no row came back");
      return row.id;
    },
    async latestVersion(styleId) {
      return must(
        "read style versions",
        await db.from("style_versions").select("version, catalog, guide_md").eq("style_id", styleId).order("version", { ascending: false }).limit(1).maybeSingle(),
      );
    },
    async addVersion(styleId, version, s) {
      must("add style version", await db.from("style_versions").insert({ style_id: styleId, version, catalog: s.catalog as never, guide_md: s.guideMd }));
    },
    async makeLive(styleId) {
      must("make style live", await db.from("styles").update({ status: "live" }).eq("id", styleId));
    },
  };
}
