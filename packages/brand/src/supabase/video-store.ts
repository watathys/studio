import { HookLetterSchema, ScriptBodySchema, VoiceJobResultSchema } from "@lore/shared";
import type { VideoStore } from "../engine/store";
import { saveHooks } from "./hooks";
import { asItem, loadApprovedBrief, loadItem, must, transition, type Db } from "./db";

async function latestVersion(db: Db, projectId: string): Promise<number | null> {
  const row = must("load shot list", await db.from("shot_lists").select("version").eq("project_id", projectId).order("version", { ascending: false }).limit(1).maybeSingle());
  return row?.version ?? null;
}

export function videoStore(db: Db): VideoStore {
  return {
    loadApprovedBrief: (id) => loadApprovedBrief(db, id),

    loadItem: (id) => loadItem(db, id),

    async itemOfProject(projectId) {
      const row = must("load item", await db.from("brand_items").select("*").eq("project_id", projectId).maybeSingle());
      return row ? asItem(row) : null;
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

    saveHooks: (projectId, hooks) => saveHooks(db, projectId, hooks),

    async updateHook(projectId, letter, patch) {
      must("save hook", await db.from("hooks").update(patch).eq("project_id", projectId).eq("letter", letter).select("letter"));
    },

    async markHookApproved(projectId, letter) {
      must("approve hook", await db.from("hooks").update({ approved: true }).eq("project_id", projectId).eq("letter", letter).select("letter"));
    },

    async setProjectVoice(projectId, voiceId) {
      must("set voice", await db.from("projects").update({ voice_id: voiceId, status: "voicing" }).eq("id", projectId).select("id"));
    },

    async loadProjectStyle(projectId) {
      const row = must("load style", await db.from("projects").select("style_version_id").eq("id", projectId).maybeSingle());
      return row?.style_version_id ?? null;
    },

    async setProjectStyle(projectId, styleVersionId) {
      must("set style", await db.from("projects").update({ style_version_id: styleVersionId }).eq("id", projectId).select("id"));
    },

    async setProjectStatus(projectId, status) {
      must("set project status", await db.from("projects").update({ status }).eq("id", projectId).select("id"));
    },

    async openNotes(projectId) {
      const version = await latestVersion(db, projectId);
      if (version === null) return null;
      const renders = must("load renders", await db.from("renders").select("id").eq("project_id", projectId).eq("shot_list_version", version));
      if (renders.length === 0) return { version, ids: [] };
      const notes = must("load notes", await db.from("revision_notes").select("id").in("render_id", renders.map((r) => r.id)).eq("status", "open"));
      return { version, ids: notes.map((n) => n.id) };
    },

    async stepsDone(projectId) {
      const project = must("load project", await db.from("projects").select("voice_id").eq("id", projectId).maybeSingle());
      if (!project) return null;
      const [script, voice, version] = await Promise.all([
        db.from("scripts").select("id").eq("project_id", projectId).not("approved_at", "is", null).order("version", { ascending: false }).limit(1).maybeSingle(),
        db.from("jobs").select("result").eq("project_id", projectId).eq("type", "voice").eq("status", "succeeded").order("created_at", { ascending: false }).limit(1).maybeSingle(),
        latestVersion(db, projectId),
      ]);
      const approved = must("load script", script);
      const run = VoiceJobResultSchema.safeParse(must("load voice job", voice)?.result);
      return {
        script: approved && project.voice_id ? { id: approved.id, voiceId: project.voice_id } : null,
        voiceRunId: run.success ? run.data.run_id : null,
        hasPlan: version !== null,
      };
    },

    transition: (itemId, from, patch) => transition(db, itemId, from, patch),
  };
}
