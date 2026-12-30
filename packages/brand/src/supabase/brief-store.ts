import { BrandBriefSchema, type BrandBrief, type BriefSource, type ReadingNote } from "@lore/shared";
import type { BriefStore } from "../engine/brief";
import { loadBrand, must, type Db } from "./db";

const UNIQUE_VIOLATION = "23505";

export function briefStore(db: Db): BriefStore {
  return {
    loadBrand: (id) => loadBrand(db, id),

    async githubInstallationNumber(installationId) {
      const row = must("load installation", await db.from("github_installations").select("installation_id").eq("id", installationId).maybeSingle());
      return row ? Number(row.installation_id) : null;
    },

    async latestCorrections(brandId) {
      const row = must("load the last brief", await db.from("brand_briefs").select("body").eq("brand_id", brandId).order("version", { ascending: false }).limit(1).maybeSingle());
      return BrandBriefSchema.shape.corrections.safeParse((row?.body as { corrections?: unknown } | null)?.corrections).data ?? [];
    },

    async saveDraftBrief(brandId, body: BrandBrief, sources: BriefSource[], note: ReadingNote) {
      // Two drafts being written at once would both want the next number: the loser takes the one after.
      for (let attempt = 0; attempt < 3; attempt++) {
        const last = must("load versions", await db.from("brand_briefs").select("version").eq("brand_id", brandId).order("version", { ascending: false }).limit(1).maybeSingle());
        const version = (last?.version ?? 0) + 1;
        const r = await db.from("brand_briefs").insert({ brand_id: brandId, version, body: body as never, sources: sources as never, reading_note: note as never, status: "draft" }).select("id, version").single();
        if (!r.error) return { id: r.data.id, version: r.data.version };
        if (r.error.code !== UNIQUE_VIOLATION) throw new Error(`save brief: ${r.error.message}`);
      }
      throw new Error("save brief: could not get a version number");
    },
  };
}
