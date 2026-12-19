import { HookLetterSchema, ScriptBodySchema } from "@lore/shared";
import type { ApproveStore, ProjectState } from "../engine/store";
import { asBrand, asItem, loadApprovedBrief, must, transition, type Db } from "./db";

export function approveStore(db: Db): ApproveStore {
  return {
    loadApprovedBrief: (id) => loadApprovedBrief(db, id),

    async loadItem(itemId) {
      const item = must("load item", await db.from("brand_items").select("*").eq("id", itemId).maybeSingle());
      if (!item) return null;
      const [brand, project] = await Promise.all([
        db.from("brands").select("*").eq("id", item.brand_id).single(),
        item.project_id ? db.from("projects").select("status").eq("id", item.project_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
      ]);
      return { item: asItem(item), brand: asBrand(must("load brand", brand)), projectStatus: (must("load project", project)?.status ?? null) as ProjectState | null };
    },

    async loadScript(projectId) {
      const r = await db.from("scripts").select("id, body, approved_at").eq("project_id", projectId).order("version", { ascending: false }).limit(1).maybeSingle();
      const row = must("load script", r);
      return row ? { scriptId: row.id, lines: ScriptBodySchema.parse(row.body), approvedAt: row.approved_at } : null;
    },

    async loadHooks(projectId) {
      const rows = must("load hooks", await db.from("hooks").select("letter, formula, spoken, on_screen, score").eq("project_id", projectId).order("letter"));
      return rows.map((h) => ({ letter: HookLetterSchema.parse(h.letter), formula: h.formula, spoken: h.spoken, on_screen: h.on_screen, score: h.score ?? 1 }));
    },

    async saveLines(scriptId, lines) {
      const r = await db.from("scripts").update({ body: lines }).eq("id", scriptId).is("approved_at", null).select("id");
      return must("save script", r).length > 0;
    },

    async approveScript(scriptId) {
      const r = await db.from("scripts").update({ approved_at: new Date().toISOString() }).eq("id", scriptId).is("approved_at", null).select("id");
      return must("approve script", r).length > 0;
    },

    async updateHook(projectId, letter, patch) {
      must("save hook", await db.from("hooks").update(patch).eq("project_id", projectId).eq("letter", letter).select("letter"));
    },

    async markHookApproved(projectId, letter) {
      must("approve hook", await db.from("hooks").update({ approved: true }).eq("project_id", projectId).eq("letter", letter).select("letter"));
    },

    async setProjectVoice(projectId, voiceId) {
      must("set voice", await db.from("projects").update({ voice_id: voiceId, status: "voicing" }).eq("id", projectId).select("id"));
    },

    async setProjectStyle(projectId, styleVersionId) {
      must("set style", await db.from("projects").update({ style_version_id: styleVersionId }).eq("id", projectId).select("id"));
    },

    transition: (itemId, from, patch) => transition(db, itemId, from, patch),
  };
}
