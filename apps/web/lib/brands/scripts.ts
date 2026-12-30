import "server-only";
import { HookLetterSchema, ScriptBodySchema, ScriptJobPayloadSchema, type BrandItem, type Hook, type ScriptLine } from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { loadItems, type JobView } from "./data";

type Client = Awaited<ReturnType<typeof createClient>>;

/** One approved idea in Video generation: its script is ready to read, still being written, or could not be written. */
export type ScriptEntry = {
  item: BrandItem;
  state: "ready" | "writing" | "stopped";
  lines: ScriptLine[];
  hooks: Hook[];
  /** The gallery style this video is made in now (the brand's, unless the founder picked another). */
  styleId: string | null;
};

type Jobs = { active: readonly JobView[]; lastFailed: readonly JobView[] };

/** Whether this one is being written. A script written again keeps its old version until the new one is there. */
export function scriptState(item: Pick<BrandItem, "id" | "status" | "note" | "updated_at">, { active, lastFailed }: Jobs): ScriptEntry["state"] {
  if (item.status === "in_review") {
    const again = active.some((j) => j.kind === "script" && ScriptJobPayloadSchema.safeParse(j.payload).data?.itemId === item.id);
    return again ? "writing" : "ready";
  }
  if (item.note) return "stopped";
  if (active.some((j) => j.kind === "week")) return "writing";
  // The last run failed as a whole after this idea was approved, so nobody will write it until it is started again.
  const failed = lastFailed.find((j) => j.kind === "week");
  return failed && Date.parse(failed.created_at) >= Date.parse(item.updated_at) ? "stopped" : "writing";
}

/** Every approved idea whose video has not been generated yet, the first approved first. */
export async function loadScripts(supabase: Client, brandId: string, loadingJobs: Promise<Jobs>): Promise<ScriptEntry[]> {
  const [newestFirst, jobs] = await Promise.all([loadItems(supabase, brandId, ["scripting", "in_review"]), loadingJobs]);
  const items = [...newestFirst].reverse();
  const projectIds = items.flatMap((i) => (i.status === "in_review" && i.project_id ? [i.project_id] : []));
  if (!projectIds.length) return items.map((item) => ({ item, state: scriptState(item, jobs), lines: [], hooks: [], styleId: null }));

  const [scripts, hooks, styleOf] = await Promise.all([
    supabase.from("scripts").select("project_id, version, body").in("project_id", projectIds).order("version", { ascending: false }),
    supabase.from("hooks").select("project_id, letter, formula, spoken, on_screen, score").in("project_id", projectIds).order("letter"),
    projectStyles(supabase, projectIds),
  ]);
  if (scripts.error) throw new Error(`scripts query failed: ${scripts.error.message}`);
  if (hooks.error) throw new Error(`hooks query failed: ${hooks.error.message}`);

  return items.map((item) => {
    const newest = scripts.data.find((s) => s.project_id === item.project_id);
    return {
      item,
      state: scriptState(item, jobs),
      lines: ScriptBodySchema.safeParse(newest?.body).data ?? [],
      hooks: hooks.data.flatMap((h) => {
        const letter = HookLetterSchema.safeParse(h.letter);
        return h.project_id === item.project_id && letter.success ? [{ letter: letter.data, formula: h.formula, spoken: h.spoken, on_screen: h.on_screen, score: h.score ?? 1 }] : [];
      }),
      styleId: (item.project_id && styleOf.get(item.project_id)) || null,
    };
  });
}

/** Which gallery style each project is made in. */
async function projectStyles(supabase: Client, projectIds: string[]): Promise<Map<string, string>> {
  const { data: projects, error } = await supabase.from("projects").select("id, style_version_id").in("id", projectIds);
  if (error) throw new Error(`projects query failed: ${error.message}`);
  const versionIds = [...new Set((projects ?? []).flatMap((p) => (p.style_version_id ? [p.style_version_id] : [])))];
  if (!versionIds.length) return new Map();
  const { data: versions, error: vError } = await createAdminClient().from("style_versions").select("id, style_id").in("id", versionIds);
  if (vError) throw new Error(`style versions query failed: ${vError.message}`);
  const styleOfVersion = new Map((versions ?? []).map((v) => [v.id, v.style_id]));
  return new Map((projects ?? []).flatMap((p) => (p.style_version_id && styleOfVersion.has(p.style_version_id) ? [[p.id, styleOfVersion.get(p.style_version_id)!]] : [])));
}
