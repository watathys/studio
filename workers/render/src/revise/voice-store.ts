import type { SupabaseClient } from "@supabase/supabase-js";
import type { LineEdit } from "@lore/ai";
import { FPS, hookLetterOf, hookLettersOf, hookPart, ScriptBodySchema, VOICE_BUCKET, VoicePartSchema, WordTimingSchema, type Database, type Part, type ShotList, type WordTiming } from "@lore/shared";

export type Take = { path: string; words: WordTiming[]; frames: number };
/** One run of the voice: a take for the body and for every hook. */
export type VoiceRun = { voiceId: string; takes: Map<Part, Take> };
export type NewAudio = { wav: Uint8Array; words: WordTiming[]; frames: number };

/** What saying lines again reads and writes. Tests use a fake. */
export interface ReviseVoiceStore {
  /** The voice run this shot list was cut to. */
  loadRun(projectId: string, list: ShotList): Promise<VoiceRun>;
  download(path: string): Promise<Uint8Array>;
  /** Stores a whole new run: the new parts, and copies of the ones that stay. */
  saveRun(projectId: string, runId: string, old: VoiceRun, audio: ReadonlyMap<Part, NewAudio>): Promise<void>;
  /** Writes the new wording into the approved script (as its next version) and the hooks. */
  saveWords(projectId: string, edits: readonly LineEdit[]): Promise<void>;
}

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

const bodyFrames = (list: ShotList) => Math.round(list.shots.reduce((end, s) => (s.part === "body" ? Math.max(end, s.end) : end), 0) * FPS);

export function supabaseReviseVoiceStore(db: SupabaseClient<Database>): ReviseVoiceStore {
  const files = db.storage.from(VOICE_BUCKET);

  async function saveScript(projectId: string, edits: readonly Extract<LineEdit, { part: "body" }>[]): Promise<void> {
    const { data, error } = await db.from("scripts").select("version, body, approved_at").eq("project_id", projectId).order("version", { ascending: false });
    if (error) fail("load script", error);
    const approved = data?.find((s) => s.approved_at);
    if (!approved) throw new Error("There is no approved script.");
    const newText = new Map(edits.map((e) => [e.line, e.text]));
    const body = ScriptBodySchema.parse(approved.body).map((l, i) => (newText.has(i) ? { ...l, line: newText.get(i)! } : l));
    const { error: insertError } = await db.from("scripts").insert({ project_id: projectId, version: data![0]!.version + 1, body, approved_at: new Date().toISOString() });
    if (insertError) fail("save script", insertError);
  }

  return {
    async loadRun(projectId, list) {
      const { data, error } = await db
        .from("voice_takes")
        .select("part, voice_id, audio_path, words, duration_s")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false });
      if (error) fail("load voice takes", error);
      const runs = new Map<string, VoiceRun>();
      for (const t of data ?? []) {
        const id = t.audio_path.split("/")[1] ?? "";
        const run = runs.get(id) ?? { voiceId: t.voice_id, takes: new Map<Part, Take>() };
        run.takes.set(VoicePartSchema.parse(t.part), { path: t.audio_path, words: WordTimingSchema.array().parse(t.words), frames: Math.round(t.duration_s * FPS) });
        runs.set(id, run);
      }
      const match = [...runs.values()].find(
        ({ takes }) => takes.get("body")?.frames === bodyFrames(list) && hookLettersOf(list).every((l) => takes.get(hookPart(l))?.frames === list.hookLength[l]),
      );
      if (!match) throw new Error("The voice has changed since this version was made.");
      return match;
    },

    async download(path) {
      const { data, error } = await files.download(path);
      if (error || !data) throw new Error(`download ${path}: ${error?.message ?? "empty"}`);
      return new Uint8Array(await data.arrayBuffer());
    },

    async saveRun(projectId, runId, old, audio) {
      const stored: string[] = [];
      try {
        const rows = [];
        for (const [part, take] of old.takes) {
          const path = `${projectId}/${runId}/${part}.wav`;
          const fresh = audio.get(part);
          const { error } = fresh ? await files.upload(path, fresh.wav, { contentType: "audio/wav", upsert: false }) : await files.copy(take.path, path);
          if (error) fail(`store ${path}`, error);
          stored.push(path);
          const { words, frames } = fresh ?? take;
          rows.push({ project_id: projectId, part, voice_id: old.voiceId, audio_path: path, words, duration_s: Math.round((frames / FPS) * 1000) / 1000 });
        }
        const { error } = await db.from("voice_takes").insert(rows);
        if (error) fail("save voice takes", error);
      } catch (e) {
        // Do not leave audio nobody points at. The first error is the one that matters.
        await files.remove(stored).catch(() => undefined);
        throw e;
      }
    },

    async saveWords(projectId, edits) {
      const lines = edits.flatMap((e) => (e.part === "body" ? [e] : []));
      if (lines.length) await saveScript(projectId, lines);
      for (const e of edits) {
        if (e.part === "body") continue;
        const { error } = await db.from("hooks").update({ spoken: e.text }).eq("project_id", projectId).eq("letter", hookLetterOf(e.part));
        if (error) fail("save hook", error);
      }
    },
  };
}
