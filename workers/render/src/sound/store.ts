import type { SupabaseClient } from "@supabase/supabase-js";
import type { SfxCache } from "@lore/ai";
import {
  FPS,
  hookLettersOf,
  MusicTrackRowSchema,
  RENDER_BUCKET,
  SOUND_BUCKET,
  SfxAssetRowSchema,
  ShotListSchema,
  WhatChangedSchema,
  type WhatChanged,
  VOICE_BUCKET,
  type Database,
  type HookLetter,
  type MusicTrack,
  type SfxAsset,
  type ShotList,
} from "@lore/shared";
import { decodeToMono48k } from "../voice/audio/ffmpeg";
import { SAMPLE_RATE } from "../voice/audio/constants";

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

/** The sound library: the two tables and the `sound` bucket. */
export interface SoundLibrary extends SfxCache {
  listSfx(): Promise<SfxAsset[]>;
  listMusic(): Promise<MusicTrack[]>;
  download(path: string): Promise<Uint8Array>;
  upload(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  upsertSfx(row: SfxAsset): Promise<void>;
  upsertMusic(row: MusicTrack): Promise<void>;
}

export type ProjectInfo = { title: string; idea: string; format: "story" | "explainer" | "howto" | "brand" };

export type VoiceWavs = { hook: Partial<Record<HookLetter, Uint8Array>>; body: Uint8Array };

/** What the sound step needs to know about a project. */
export interface SoundProjectStore {
  loadInfo(projectId: string): Promise<ProjectInfo>;
  /** The latest version, or the one asked for. */
  loadShotList(projectId: string, version?: number): Promise<{ version: number; list: ShotList; /** Set on a version made from the user's notes. */ changes?: WhatChanged | null }>;
  /** Saves the next version and returns its number. */
  saveShotList(projectId: string, list: ShotList, note: string, changes: WhatChanged | null): Promise<number>;
  /** The voice run that matches this shot list (same hook lengths). Throws when the voice changed since the plan. */
  loadVoice(projectId: string, list: ShotList): Promise<VoiceWavs>;
  uploadMix(path: string, wav: Uint8Array): Promise<void>;
}

async function download(db: SupabaseClient<Database>, bucket: string, path: string): Promise<Uint8Array> {
  const { data, error } = await db.storage.from(bucket).download(path);
  if (error || !data) throw new Error(`download ${bucket}/${path}: ${error?.message ?? "empty"}`);
  return new Uint8Array(await data.arrayBuffer());
}

export function supabaseSoundLibrary(db: SupabaseClient<Database>): SoundLibrary {
  const library: SoundLibrary = {
    async listSfx() {
      const { data, error } = await db.from("sfx_assets").select("*").order("id");
      if (error) fail("list sound effects", error);
      return SfxAssetRowSchema.array().parse(data ?? []);
    },
    async listMusic() {
      const { data, error } = await db.from("music_tracks").select("*").order("id");
      if (error) fail("list music", error);
      return MusicTrackRowSchema.array().parse(data ?? []);
    },
    download: (path) => download(db, SOUND_BUCKET, path),
    async upload(path, bytes, contentType) {
      const { error } = await db.storage.from(SOUND_BUCKET).upload(path, bytes, { contentType, upsert: true });
      if (error) fail(`upload ${path}`, error);
    },
    async upsertSfx(row) {
      const { error } = await db.from("sfx_assets").upsert(SfxAssetRowSchema.parse(row));
      if (error) fail(`save sound effect ${row.id}`, error);
    },
    async upsertMusic(row) {
      const { error } = await db.from("music_tracks").upsert(MusicTrackRowSchema.parse(row));
      if (error) fail(`save music track ${row.id}`, error);
    },

    async findGenerated(name) {
      const { data, error } = await db.from("sfx_assets").select("*").eq("license", "generated").eq("name", name).limit(1);
      if (error) fail("look up generated sound", error);
      return data?.[0] ? SfxAssetRowSchema.parse(data[0]) : null;
    },
    async saveGenerated(asset, mp3) {
      const samples = await decodeToMono48k(mp3);
      const row: SfxAsset = {
        ...asset,
        duration: Math.max(0.001, Math.round((samples.length / SAMPLE_RATE) * 1000) / 1000),
        license: "generated",
        path: `sfx/${asset.id}.mp3`,
      };
      await library.upload(row.path, mp3, "audio/mpeg");
      await library.upsertSfx(row);
      return row;
    },
  };
  return library;
}

export function supabaseSoundProjectStore(db: SupabaseClient<Database>): SoundProjectStore {
  return {
    async loadInfo(projectId) {
      const { data, error } = await db.from("projects").select("title, idea, format").eq("id", projectId).maybeSingle();
      if (error) fail("load project", error);
      if (!data) throw new Error(`project ${projectId} not found`);
      return { title: data.title, idea: data.idea ?? "", format: data.format };
    },

    async loadShotList(projectId, version) {
      let q = db.from("shot_lists").select("version, json, changes").eq("project_id", projectId);
      q = version ? q.eq("version", version) : q.order("version", { ascending: false }).limit(1);
      const { data, error } = await q;
      if (error) fail("load shot list", error);
      const row = data?.[0];
      if (!row) throw new Error(version ? `shot list v${version} not found` : "this project has no shot list yet");
      return { version: row.version, list: ShotListSchema.parse(row.json), changes: WhatChangedSchema.nullable().catch(null).parse(row.changes) };
    },

    async saveShotList(projectId, list, note, changes) {
      // max + 1; the unique (project, version) index settles a race, so retry once.
      for (let attempt = 0; ; attempt++) {
        const { data: last, error } = await db
          .from("shot_lists")
          .select("version")
          .eq("project_id", projectId)
          .order("version", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) fail("find last shot list version", error);
        const version = (last?.version ?? 0) + 1;
        const { error: insertError } = await db.from("shot_lists").insert({ project_id: projectId, version, json: list as never, note, changes });
        if (!insertError) return version;
        if (attempt >= 1 || insertError.code !== "23505") fail("save shot list", insertError);
      }
    },

    async loadVoice(projectId, list) {
      const { data, error } = await db
        .from("voice_takes")
        .select("part, audio_path, duration_s, created_at")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false });
      if (error) fail("load voice takes", error);

      // Takes live at <project>/<run>/<part>.wav. Newest run whose six parts match the shot list.
      const runs = new Map<string, Map<string, { path: string; frames: number }>>();
      for (const t of data ?? []) {
        const run = t.audio_path.split("/")[1] ?? "";
        runs.set(run, (runs.get(run) ?? new Map()).set(t.part, { path: t.audio_path, frames: Math.round(t.duration_s * FPS) }));
      }
      const bodyEnd = Math.round(list.shots.reduce((end, s) => (s.part === "body" ? Math.max(end, s.end) : end), 0) * FPS);
      const fits = [...runs.values()].filter(
        (parts) => parts.has("body") && hookLettersOf(list).every((l) => parts.get(`hook_${l}`)?.frames === list.hookLength[l]),
      );
      // Runs can share their hooks: lines of the body said again make a new run with the old hooks in it.
      const match = fits.find((parts) => parts.get("body")!.frames === bodyEnd) ?? fits[0];
      if (!match) throw new Error("The voice has changed since this shot list was planned (the hook lengths differ). Plan again.");

      const hook: Partial<Record<HookLetter, Uint8Array>> = {};
      for (const l of hookLettersOf(list)) hook[l] = await download(db, VOICE_BUCKET, match.get(`hook_${l}`)!.path);
      return { hook, body: await download(db, VOICE_BUCKET, match.get("body")!.path) };
    },

    async uploadMix(path, wav) {
      const { error } = await db.storage.from(RENDER_BUCKET).upload(path, wav, { contentType: "audio/wav", upsert: true });
      if (error) fail(`upload ${path}`, error);
    },
  };
}
