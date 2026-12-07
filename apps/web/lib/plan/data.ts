import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@lore/shared";

export type PlanJobView = { id: string; status: Database["public"]["Tables"]["jobs"]["Row"]["status"]; error: string | null };
export type ShotListVersionView = { version: number; note: string | null; createdAt: string };

/**
 * The latest plan job and every shot list version saved so far, through the user's client (RLS decides
 * access). The big `json` column is not read here: the page only needs the version numbers and notes.
 */
export async function loadPlanState(supabase: SupabaseClient<Database>, projectId: string) {
  const [{ data: job }, { data: versions }] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, status, result")
      .eq("project_id", projectId)
      .eq("type", "plan")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("shot_lists").select("version, note, created_at").eq("project_id", projectId).order("version", { ascending: true }),
  ]);

  const result = (job?.result ?? null) as { error?: unknown } | null;
  return {
    job: job ? ({ id: job.id, status: job.status, error: typeof result?.error === "string" ? result.error : null } satisfies PlanJobView) : null,
    versions: (versions ?? []).map((v): ShotListVersionView => ({ version: v.version, note: v.note, createdAt: v.created_at })),
  };
}
