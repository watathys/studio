import "server-only";
import { RENDER_BUCKET, VOICE_BUCKET } from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";

/** Buckets that keep a project's files under `<project id>/`. */
const BUCKETS = [VOICE_BUCKET, RENDER_BUCKET] as const;

type Admin = ReturnType<typeof createAdminClient>;

/** Every file under a folder, however deep. (Storage lists one level at a time; a folder has no `id`.) */
async function filesUnder(admin: Admin, bucket: string, folder: string): Promise<string[]> {
  const files: string[] = [];
  const queue = [folder];
  while (queue.length) {
    const dir = queue.shift()!;
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await admin.storage.from(bucket).list(dir, { limit: 1000, offset });
      if (error) throw new Error(`list ${bucket}/${dir}: ${error.message}`);
      for (const entry of data ?? []) (entry.id ? files : queue).push(`${dir}/${entry.name}`);
      if ((data?.length ?? 0) < 1000) break;
    }
  }
  return files;
}

/**
 * Removes the voice and video files of a deleted project. The database rows are already gone, so this only saves
 * space: a failure is logged and never shown to the person.
 */
export async function removeProjectFiles(projectId: string): Promise<void> {
  const admin = createAdminClient();
  for (const bucket of BUCKETS) {
    try {
      const files = await filesUnder(admin, bucket, projectId);
      for (let i = 0; i < files.length; i += 100) {
        const { error } = await admin.storage.from(bucket).remove(files.slice(i, i + 100));
        if (error) throw new Error(error.message);
      }
    } catch (e) {
      console.error(`[projects] could not clean up ${bucket}/${projectId}:`, e instanceof Error ? e.message : e);
    }
  }
}
