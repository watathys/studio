import type { SupabaseClient } from "@supabase/supabase-js";
import { RENDER_BUCKET, type Database } from "@lore/shared";
import { signFootage } from "../render/footage";
import type { StillsStore } from "./run-stills-job";

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

/** Supabase-backed store. The `renders` table is the queue: `queued` rows of kind `still` are the jobs. */
export function supabaseStillsStore(db: SupabaseClient<Database>): StillsStore {
  return {
    async claimNext() {
      const { data: queued, error } = await db
        .from("renders")
        .select("id, project_id, shot_list_version")
        .eq("kind", "still")
        .eq("status", "queued")
        .order("created_at", { ascending: true })
        .limit(1);
      if (error) fail("look for stills jobs", error);
      const row = queued?.[0];
      if (!row) return null;
      // Only one worker wins this update: the status check makes it a compare-and-set.
      const { data: won, error: claimError } = await db
        .from("renders")
        .update({ status: "running", progress: 0 })
        .eq("id", row.id)
        .eq("status", "queued")
        .select("id");
      if (claimError) fail("claim stills job", claimError);
      if (!won?.length) return null;
      return { renderId: row.id, projectId: row.project_id, version: row.shot_list_version };
    },

    async loadShotList(projectId, version) {
      const { data, error } = await db.from("shot_lists").select("json").eq("project_id", projectId).eq("version", version).maybeSingle();
      if (error) fail("load shot list", error);
      if (!data) throw new Error(`shot list v${version} of project ${projectId} not found`);
      return data.json;
    },

    signFootage: (paths) => signFootage(db, paths),

    async upload(path, body, contentType) {
      const { error } = await db.storage.from(RENDER_BUCKET).upload(path, body, { contentType, upsert: true });
      if (error) fail(`upload ${path}`, error);
    },

    async setProgress(renderId, percent) {
      const { error } = await db.from("renders").update({ progress: percent }).eq("id", renderId);
      if (error) fail("set progress", error);
    },

    async finish(renderId, outcome) {
      const patch =
        outcome.status === "succeeded"
          ? { status: "succeeded" as const, progress: 100, path: outcome.path, error: null }
          : { status: "failed" as const, error: outcome.error };
      const { error } = await db.from("renders").update(patch).eq("id", renderId);
      if (error) fail("finish stills job", error);
    },
  };
}
