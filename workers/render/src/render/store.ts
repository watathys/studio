import fs from "node:fs/promises";
import type { SupabaseClient } from "@supabase/supabase-js";
import { signFootage } from "./footage";
import {
  RENDER_BUCKET,
  RenderShotRowSchema,
  ShotClipRowSchema,
  ShotListSchema,
  type Database,
  type RenderShotRow,
  type ShotClipRow,
  type ShotList,
} from "@lore/shared";

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

export type ShotSeed = { shot_id: string; position: number; clip_key: string };
export type ShotPatch = Partial<{ status: RenderShotRow["status"]; thumb: string | null; attempts: number; error: string | null; qa: unknown; clip_key: string }>;
export type RenderPatch = Partial<{ status: "queued" | "running" | "succeeded" | "failed"; progress: number; path: string | null; error: string | null }>;

/** Everything the draft, final, shot and QA jobs read and write. Tests use a fake. */
export interface RenderStore {
  loadShotList(projectId: string, version: number): Promise<ShotList>;
  /** An address to read each clip of a website from, for the time a render takes. */
  signFootage(paths: string[]): Promise<Record<string, string>>;

  getClip(key: string): Promise<ShotClipRow | null>;
  saveClip(row: Pick<ShotClipRow, "key" | "path" | "frames" | "thumb" | "bytes">): Promise<void>;
  touchClips(keys: string[]): Promise<void>;
  deleteClip(key: string): Promise<void>;

  /** Copies a file of the `renders` bucket to disk. False when it does not exist. */
  downloadFile(path: string, to: string): Promise<boolean>;
  uploadFile(path: string, file: string, contentType: string): Promise<void>;

  /** One row per shot clip of a job, for the contact sheet on the page. Safe to call again on a re-run. */
  seedShots(jobId: string, projectId: string, shots: ShotSeed[]): Promise<void>;
  updateShot(jobId: string, shotId: string, patch: ShotPatch): Promise<void>;
  listShots(jobId: string): Promise<RenderShotRow[]>;

  setRender(renderId: string, patch: RenderPatch): Promise<void>;
}

export function supabaseRenderStore(db: SupabaseClient<Database>): RenderStore {
  return {
    async loadShotList(projectId, version) {
      const { data, error } = await db.from("shot_lists").select("json").eq("project_id", projectId).eq("version", version).maybeSingle();
      if (error) fail("load shot list", error);
      if (!data) throw new Error(`shot list v${version} of project ${projectId} not found`);
      return ShotListSchema.parse(data.json);
    },

    signFootage: (paths) => signFootage(db, paths),

    async getClip(key) {
      const { data, error } = await db.from("shot_clips").select("*").eq("key", key).maybeSingle();
      if (error) fail("look up clip", error);
      return data ? ShotClipRowSchema.parse(data) : null;
    },
    async saveClip(row) {
      const { error } = await db.from("shot_clips").upsert({ ...row, last_used_at: new Date().toISOString() });
      if (error) fail("save clip", error);
    },
    async touchClips(keys) {
      if (keys.length === 0) return;
      const { error } = await db.from("shot_clips").update({ last_used_at: new Date().toISOString() }).in("key", keys);
      if (error) fail("touch clips", error);
    },
    async deleteClip(key) {
      const { error } = await db.from("shot_clips").delete().eq("key", key);
      if (error) fail("delete clip", error);
    },

    async downloadFile(path, to) {
      const { data, error } = await db.storage.from(RENDER_BUCKET).download(path);
      if (error || !data) return false;
      await fs.writeFile(to, Buffer.from(await data.arrayBuffer()));
      return true;
    },
    async uploadFile(path, file, contentType) {
      const { error } = await db.storage.from(RENDER_BUCKET).upload(path, await fs.readFile(file), { contentType, upsert: true });
      if (error) fail(`upload ${path}`, error);
    },

    async seedShots(jobId, projectId, shots) {
      const rows = shots.map((s) => ({ job_id: jobId, project_id: projectId, ...s, status: "queued" as const, attempts: 0, error: null, qa: null }));
      const { error } = await db.from("render_shots").upsert(rows, { onConflict: "job_id,shot_id" });
      if (error) fail("list the shots", error);
    },
    async updateShot(jobId, shotId, patch) {
      const { error } = await db
        .from("render_shots")
        .update(patch as never)
        .eq("job_id", jobId)
        .eq("shot_id", shotId);
      if (error) fail(`update shot ${shotId}`, error);
    },
    async listShots(jobId) {
      const { data, error } = await db.from("render_shots").select("*").eq("job_id", jobId).order("position");
      if (error) fail("list the shots", error);
      return RenderShotRowSchema.array().parse(data ?? []);
    },

    async setRender(renderId, patch) {
      const { error } = await db.from("renders").update(patch).eq("id", renderId);
      if (error) fail("update render", error);
    },
  };
}
