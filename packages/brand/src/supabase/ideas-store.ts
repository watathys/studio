import type { IdeaStore } from "../engine/store";
import { ContentKindSchema, ReportNarrativeSchema } from "@lore/shared";
import { loadApprovedBrief, loadBrand, loadItem, must, transition, type Db } from "./db";

export function ideasStore(db: Db): IdeaStore {
  return {
    loadBrand: (id) => loadBrand(db, id),
    loadApprovedBrief: (id) => loadApprovedBrief(db, id),

    loadItem: (id) => loadItem(db, id),
    transition: (itemId, from, patch) => transition(db, itemId, from, patch),

    async listSuggested(brandId) {
      return must("list ideas", await db.from("brand_items").select("slot, kind, title, purpose").eq("brand_id", brandId).order("slot"));
    },

    async insertIdeas(brandId, briefId, rows) {
      if (!rows.length) return 0;
      const r = await db
        .from("brand_items")
        .insert(
          rows.map((x) => ({
            brand_id: brandId,
            brief_id: briefId,
            slot: x.slot,
            kind: x.idea.kind,
            pillar: x.idea.pillar,
            title: x.idea.title,
            idea: x.idea.idea,
            hook_draft: x.idea.notes,
            length_s: x.length_s,
            purpose: x.purpose,
            founder_note: x.founder_note,
          })),
        )
        .select("id");
      return must("save ideas", r).length;
    },

    async latestNextIdeas(brandId) {
      const r = await db.from("brand_reports").select("narrative").eq("brand_id", brandId).order("period", { ascending: false }).limit(1).maybeSingle();
      const row = must("load last report", r);
      const parsed = ReportNarrativeSchema.safeParse(row?.narrative);
      if (!parsed.success) return [];
      return parsed.data.next.map((n) => ({ kind: ContentKindSchema.parse(n.kind), pillar: n.pillar, idea: n.idea, hook_angle: n.hook_angle }));
    },
  };
}
