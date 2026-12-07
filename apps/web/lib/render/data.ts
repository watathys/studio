import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  HOOK_LETTERS,
  RENDER_BUCKET,
  latestRenderJob,
  toJobView,
  toShotView,
  type Database,
  type HookLetter,
  type JobView,
  type ShotView,
} from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";

export type VideoView = { hook: HookLetter; kind: "draft" | "final"; url: string };

export type RenderState = {
  jobs: JobView[];
  shots: ShotView[];
  videos: VideoView[];
  /** Pro and Agency can ask for 1440 x 2560. */
  canPro: boolean;
};

/**
 * The pipeline's jobs, the contact sheet of the latest render, and the finished videos with short-lived signed
 * URLs. Rows come through the user's client (RLS decides access); only the signing uses the service role,
 * because the bucket has no user policies.
 */
export async function loadRenderState(supabase: SupabaseClient<Database>, projectId: string): Promise<RenderState> {
  const { data: jobRows } = await supabase
    .from("jobs")
    .select("id, type, status, created_at, progress, result, payload")
    .eq("project_id", projectId)
    .in("type", ["plan", "sound", "render", "qa", "notify"])
    .order("created_at", { ascending: false })
    .limit(60);
  const jobs = (jobRows ?? []).flatMap((r) => toJobView(r) ?? []);
  const render = latestRenderJob(jobs);

  const [{ data: shotRows }, { data: renderRows }, { data: profile }] = await Promise.all([
    render
      ? supabase.from("render_shots").select("job_id, shot_id, position, status, thumb").eq("job_id", render.id).order("position")
      : Promise.resolve({ data: [] }),
    render
      ? supabase
          .from("renders")
          .select("hook_letter, path, kind, created_at")
          .eq("project_id", projectId)
          .eq("kind", render.kind ?? "draft")
          .eq("status", "succeeded")
          .not("path", "is", null)
          .order("created_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [] }),
    supabase.from("profiles").select("plan").maybeSingle(),
  ]);

  // Newest finished video of each hook.
  const newest = new Map<HookLetter, { path: string; kind: "draft" | "final" }>();
  for (const r of renderRows ?? []) {
    if (r.hook_letter && r.path && !newest.has(r.hook_letter) && (r.kind === "draft" || r.kind === "final")) newest.set(r.hook_letter, { path: r.path, kind: r.kind });
  }
  let videos: VideoView[] = [];
  if (newest.size) {
    const { data: signed } = await createAdminClient()
      .storage.from(RENDER_BUCKET)
      .createSignedUrls([...newest.values()].map((v) => v.path), 3600);
    const urls = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
    videos = HOOK_LETTERS.flatMap((hook) => {
      const v = newest.get(hook);
      const url = v && urls.get(v.path);
      return v && url ? [{ hook, kind: v.kind, url }] : [];
    });
  }

  return {
    jobs,
    shots: (shotRows ?? []).flatMap((r) => toShotView(r) ?? []),
    videos,
    canPro: profile?.plan === "pro" || profile?.plan === "agency",
  };
}
