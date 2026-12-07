import type { SupabaseClient } from "@supabase/supabase-js";
import {
  HookLetterSchema,
  isHookRun,
  ScriptBodySchema,
  VOICE_BUCKET,
  VoiceJobPayloadSchema,
  type Database,
  type Hook,
  type InsertRow,
  type ScriptLine,
  type VoiceJobPayload,
} from "@lore/shared";

export type ClaimedJob = {
  id: string;
  projectId: string;
  createdAt: string;
  payload: VoiceJobPayload;
};

/** Everything the voice step reads and writes. Tests use a fake. */
export interface VoiceStore {
  /** Marks the job running (and counts the attempt). Throws if it is not a runnable voice job. */
  claimJob(jobId: string): Promise<ClaimedJob>;
  hasNewerVoiceJob(projectId: string, createdAt: string): Promise<boolean>;
  loadApprovedScript(projectId: string, scriptId: string): Promise<ScriptLine[]>;
  loadHooks(projectId: string): Promise<Hook[]>;
  upload(path: string, wav: Buffer): Promise<void>;
  removeFiles(paths: string[]): Promise<void>;
  saveTakes(rows: InsertRow<"voice_takes">[]): Promise<void>;
  /** Inserts the `plan` job and returns its id. */
  enqueuePlan(projectId: string, runId: string): Promise<string>;
  setProjectStatus(projectId: string, status: "planning" | "failed"): Promise<void>;
  finishJob(jobId: string, status: "succeeded" | "failed" | "canceled", result: Record<string, unknown>): Promise<void>;
}

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

export function supabaseVoiceStore(db: SupabaseClient<Database>): VoiceStore {
  return {
    async claimJob(jobId) {
      const { data: job, error } = await db.from("jobs").select("*").eq("id", jobId).maybeSingle();
      if (error) fail("load job", error);
      if (!job || job.type !== "voice") throw new Error(`job ${jobId} is not a voice job`);
      if (job.status === "succeeded" || job.status === "canceled") throw new Error(`job ${jobId} is already ${job.status}`);

      const payload = VoiceJobPayloadSchema.parse(job.payload);
      const { error: upd } = await db
        .from("jobs")
        .update({ status: "running", started_at: new Date().toISOString(), attempts: job.attempts + 1 })
        .eq("id", jobId);
      if (upd) fail("mark job running", upd);
      return { id: job.id, projectId: job.project_id, createdAt: job.created_at, payload };
    },

    async hasNewerVoiceJob(projectId, createdAt) {
      const { data, error } = await db
        .from("jobs")
        .select("id")
        .eq("project_id", projectId)
        .eq("type", "voice")
        .gt("created_at", createdAt)
        .limit(1);
      if (error) fail("check newer voice job", error);
      return (data?.length ?? 0) > 0;
    },

    async loadApprovedScript(projectId, scriptId) {
      const { data, error } = await db
        .from("scripts")
        .select("body, approved_at")
        .eq("id", scriptId)
        .eq("project_id", projectId)
        .maybeSingle();
      if (error) fail("load script", error);
      if (!data) throw new Error("script not found");
      if (!data.approved_at) throw new Error("script is not approved");
      return ScriptBodySchema.parse(data.body);
    },

    async loadHooks(projectId) {
      const { data, error } = await db
        .from("hooks")
        .select("letter, formula, spoken, on_screen, score")
        .eq("project_id", projectId);
      if (error) fail("load hooks", error);
      const hooks = (data ?? []).map((h) => ({
        letter: HookLetterSchema.parse(h.letter),
        formula: h.formula,
        spoken: h.spoken,
        on_screen: h.on_screen,
        score: h.score ?? 1,
      }));
      if (!isHookRun(hooks.map((h) => h.letter))) throw new Error(`expected hooks A, B, C... with no gaps (1 to 5), found ${hooks.map((h) => h.letter).sort().join("") || "none"}`);
      return hooks.sort((a, b) => a.letter.localeCompare(b.letter));
    },

    async upload(path, wav) {
      const { error } = await db.storage.from(VOICE_BUCKET).upload(path, wav, { contentType: "audio/wav", upsert: false });
      if (error) fail(`upload ${path}`, error);
    },

    async removeFiles(paths) {
      if (paths.length) await db.storage.from(VOICE_BUCKET).remove(paths);
    },

    async saveTakes(rows) {
      const { error } = await db.from("voice_takes").insert(rows);
      if (error) fail("save voice takes", error);
    },

    async enqueuePlan(projectId, runId) {
      const { data, error } = await db
        .from("jobs")
        .insert({ project_id: projectId, type: "plan", payload: { voice_run_id: runId } })
        .select("id")
        .single();
      if (error) fail("enqueue plan", error);
      return data!.id;
    },

    async setProjectStatus(projectId, status) {
      const { error } = await db.from("projects").update({ status }).eq("id", projectId);
      if (error) fail("set project status", error);
    },

    async finishJob(jobId, status, result) {
      const { error } = await db
        .from("jobs")
        .update({ status, result: result as never, finished_at: new Date().toISOString() })
        .eq("id", jobId);
      if (error) fail("finish job", error);
    },
  };
}
