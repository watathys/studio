import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { VOICE_BUCKET, type Database } from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";

export type VoiceJobView = { id: string; status: Database["public"]["Tables"]["jobs"]["Row"]["status"]; error: string | null };
export type VoiceTakeView = { part: string; url: string; durationS: number; voiceId: string };

const dirOf = (path: string) => path.slice(0, path.lastIndexOf("/"));

/**
 * The latest voice job and the takes of the latest run, with short-lived signed URLs.
 * Access is checked first through the user's client (RLS on jobs and voice_takes);
 * the signing itself uses the service role because the bucket has no user policies.
 */
export async function loadVoiceState(supabase: SupabaseClient<Database>, projectId: string) {
  const [{ data: job }, { data: takes }] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, status, result")
      .eq("project_id", projectId)
      .eq("type", "voice")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("voice_takes")
      .select("part, voice_id, audio_path, duration_s")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(24),
  ]);

  const result = (job?.result ?? null) as { error?: unknown } | null;
  const jobView: VoiceJobView | null = job
    ? { id: job.id, status: job.status, error: typeof result?.error === "string" ? result.error : null }
    : null;

  // Only the most recent run: all of its parts share one folder.
  const latestDir = takes?.[0] ? dirOf(takes[0].audio_path) : null;
  const latest = (takes ?? []).filter((t) => dirOf(t.audio_path) === latestDir);

  let takeViews: VoiceTakeView[] = [];
  if (latest.length) {
    const { data: signed } = await createAdminClient()
      .storage.from(VOICE_BUCKET)
      .createSignedUrls(latest.map((t) => t.audio_path), 3600);
    const urls = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
    takeViews = latest.flatMap((t) => {
      const url = urls.get(t.audio_path);
      return url ? [{ part: t.part, url, durationS: Number(t.duration_s), voiceId: t.voice_id }] : [];
    });
    takeViews.sort((a, b) => (a.part === "body" ? -1 : b.part === "body" ? 1 : a.part.localeCompare(b.part)));
  }

  return { job: jobView, takes: takeViews };
}
