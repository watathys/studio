import type { SupabaseClient } from "@supabase/supabase-js";
import { adCuts, SITE_CLIPS_BUCKET, type Database, type ShotList } from "@lore/shared";

/** Longer than any render, with its retries. */
const READABLE_S = 24 * 60 * 60;

/** The clips of a website that a shot list shows. */
export const footagePaths = (list: ShotList): string[] => [...new Set(list.shots.flatMap((s) => [...(s.footage ? [s.footage.path] : []), ...(s.ad ? adCuts(s.ad).map((c) => c.path) : [])]))];

/** Signed addresses for clips in the private bucket. Throws when one is missing: a video without it would look broken. */
export async function signFootage(db: SupabaseClient<Database>, paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data, error } = await db.storage.from(SITE_CLIPS_BUCKET).createSignedUrls(paths, READABLE_S);
  if (error) throw new Error(`open the clips of the website: ${error.message}`);
  const urls = Object.fromEntries((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])));
  const missing = paths.filter((p) => !urls[p]);
  if (missing.length) throw new Error(`clips of the website are missing: ${missing.join(", ")}`);
  return urls;
}
