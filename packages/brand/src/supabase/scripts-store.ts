import { HookLetterSchema, ScriptBodySchema, type Hook } from "@lore/shared";
import type { ProjectState, ScriptStore } from "../engine/store";
import { loadPastResults } from "./past-results";
import { saveHooks } from "./hooks";
import { asItem, loadApprovedBrief, loadBrand, must, transition, type Db } from "./db";

/** Enough to see how the last videos opened. */
const EARLIER_HOOKS = 8;

export function scriptsStore(db: Db): ScriptStore {
  return {
    loadBrand: (id) => loadBrand(db, id),
    loadApprovedBrief: (id) => loadApprovedBrief(db, id),

    loadPastResults: (id, now) => loadPastResults(db, id, now),

    async loadEarlierHooks(brandId) {
      const r = await db.from("brand_items").select("hook_spoken").eq("brand_id", brandId).not("hook_spoken", "is", null).order("updated_at", { ascending: false }).limit(EARLIER_HOOKS);
      return must("load earlier hooks", r).flatMap((i) => i.hook_spoken ?? []);
    },

    async listToWrite(brandId) {
      const r = await db.from("brand_items").select("*").eq("brand_id", brandId).eq("status", "scripting").is("note", null).order("updated_at");
      return must("list approved ideas", r).map(asItem);
    },

    async loadItems(brandId, ids) {
      if (!ids.length) return [];
      return must("load items", await db.from("brand_items").select("*").eq("brand_id", brandId).in("id", [...ids])).map(asItem);
    },

    async loadDraft(projectId) {
      const project = must("load project", await db.from("projects").select("id").eq("id", projectId).maybeSingle());
      if (!project) return null;
      const [script, hooks] = await Promise.all([
        db.from("scripts").select("id").eq("project_id", projectId).order("version", { ascending: false }).limit(1).maybeSingle(),
        db.from("hooks").select("letter", { count: "exact", head: true }).eq("project_id", projectId),
      ]);
      return { projectId, scriptId: must("load script", script)?.id ?? null, hasHooks: (hooks.count ?? 0) > 0 };
    },

    async createProject(p) {
      const r = await db
        .from("projects")
        .insert({
          workspace_id: p.workspaceId,
          created_by: p.createdBy,
          title: p.title.slice(0, 200),
          format: p.format,
          idea: p.idea,
          style_version_id: p.styleVersionId,
          length_s: p.lengthS,
          voice_id: p.voiceId,
        })
        .select("id")
        .single();
      return must("create project", r).id;
    },

    async linkProject(itemId, projectId) {
      const r = await db.from("brand_items").update({ project_id: projectId }).eq("id", itemId).eq("status", "scripting").is("project_id", null).select("id");
      return must("link project", r).length > 0;
    },

    async deleteProject(projectId) {
      must("delete project", await db.from("projects").delete().eq("id", projectId).select("id"));
    },

    async styleInfo(styleVersionId) {
      if (!styleVersionId) return { slug: "default", guide: undefined };
      const version = must("load style", await db.from("style_versions").select("guide_md, style_id").eq("id", styleVersionId).maybeSingle());
      if (!version) return { slug: "default", guide: undefined };
      const style = must("load style", await db.from("styles").select("slug").eq("id", version.style_id).maybeSingle());
      return { slug: style?.slug ?? "default", guide: version.guide_md || undefined };
    },

    async saveDraft(projectId, lines, hooks) {
      const latest = must("load script", await db.from("scripts").select("version").eq("project_id", projectId).order("version", { ascending: false }).limit(1).maybeSingle());
      must("save script", await db.from("scripts").insert({ project_id: projectId, version: (latest?.version ?? 0) + 1, body: lines }).select("id"));
      await saveHooks(db, projectId, hooks);
      must("update project", await db.from("projects").update({ status: "scripting" satisfies ProjectState }).eq("id", projectId).select("id"));
    },

    async loadScriptLines(projectId) {
      const r = await db.from("scripts").select("body").eq("project_id", projectId).order("version", { ascending: false }).limit(1).maybeSingle();
      const row = must("load script", r);
      return row ? ScriptBodySchema.parse(row.body) : [];
    },

    async loadHooks(projectId): Promise<Hook[]> {
      const rows = must("load hooks", await db.from("hooks").select("letter, formula, spoken, on_screen, score").eq("project_id", projectId).order("letter"));
      return rows.map((h) => ({ letter: HookLetterSchema.parse(h.letter), formula: h.formula, spoken: h.spoken, on_screen: h.on_screen, score: h.score ?? 1 }));
    },

    transition: (itemId, from, patch) => transition(db, itemId, from, patch),
  };
}
