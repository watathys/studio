import type { CalendarStore } from "../engine/store";
import { ContentKindSchema, ReportNarrativeSchema } from "@lore/shared";
import { asItem, loadApprovedBrief, loadBrand, must, type Db } from "./db";

export function calendarStore(db: Db): CalendarStore {
  return {
    loadBrand: (id) => loadBrand(db, id),
    loadApprovedBrief: (id) => loadApprovedBrief(db, id),

    async listItemsFrom(brandId, from) {
      const r = await db.from("brand_items").select("*").eq("brand_id", brandId).gte("scheduled_for", from.toISOString()).order("slot");
      return must("list calendar", r).map(asItem);
    },

    async deleteIdeas(itemIds) {
      if (!itemIds.length) return 0;
      // Only ideas nobody has started on: the status and the project are checked by the database, not by the caller.
      const r = await db.from("brand_items").delete().in("id", [...itemIds]).eq("status", "idea").is("project_id", null).select("id");
      return must("delete ideas", r).length;
    },

    async nextSlotNumber(brandId) {
      const r = await db.from("brand_items").select("slot").eq("brand_id", brandId).order("slot", { ascending: false }).limit(1).maybeSingle();
      const row = must("next slot", r);
      return row ? row.slot + 1 : 0;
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
            scheduled_for: x.scheduled_for.toISOString(),
            kind: x.kind,
            pillar: x.pillar,
            title: x.idea.title,
            idea: x.idea.idea,
            hook_draft: x.idea.hook as never,
            length_s: x.length_s,
          })),
        )
        .select("id");
      return must("save calendar", r).length;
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
