import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { locate, reviewTimeline, type Located } from "@lore/renderer/review";
import { ShotListSchema, type Database, type HookLetter, type ShotList } from "@lore/shared";

type Client = SupabaseClient<Database>;

// A shot list version never changes once saved, so the parsed list (and the renderer's plan, which is cached on it) is kept.
const lists = new Map<string, ShotList>();
const MAX_LISTS = 24;

export async function loadShotList(supabase: Client, projectId: string, version: number): Promise<ShotList | null> {
  const key = `${projectId}:${version}`;
  const cached = lists.get(key);
  if (cached) return cached;
  const { data, error } = await supabase.from("shot_lists").select("json").eq("project_id", projectId).eq("version", version).maybeSingle();
  if (error) throw new Error(`shot list query failed: ${error.message}`);
  if (!data) return null;
  const list = ShotListSchema.parse(data.json);
  if (lists.size >= MAX_LISTS) lists.delete(lists.keys().next().value as string);
  lists.set(key, list);
  return list;
}

export type RenderHit = Located & { hook: HookLetter };

/**
 * Which shot is on screen at `frame` of this render's video, and which character or prop is under (x, y).
 * `null` when the render is not one the user can see (RLS) or is not a hook video.
 * Access is decided by the user's own client; the shot list is only read after that.
 */
export async function locateOnRender(supabase: Client, renderId: string, frame: number, x: number, y: number): Promise<RenderHit | null> {
  const { data: render, error } = await supabase
    .from("renders")
    .select("project_id, shot_list_version, hook_letter, kind")
    .eq("id", renderId)
    .maybeSingle();
  if (error) throw new Error(`render query failed: ${error.message}`);
  if (!render || !render.hook_letter || (render.kind !== "draft" && render.kind !== "final")) return null;
  const list = await loadShotList(supabase, render.project_id, render.shot_list_version);
  if (!list) return null;
  return { ...locate(list, render.hook_letter, frame, x, y), hook: render.hook_letter };
}

/** The first frame of a shot on this render's video, or null when the render is not visible or has no such shot. */
export async function shotStartOnRender(supabase: Client, renderId: string, shotId: string): Promise<{ frame: number; hook: HookLetter } | null> {
  const { data: render, error } = await supabase.from("renders").select("project_id, shot_list_version, hook_letter, kind").eq("id", renderId).maybeSingle();
  if (error) throw new Error(`render query failed: ${error.message}`);
  if (!render || !render.hook_letter || (render.kind !== "draft" && render.kind !== "final")) return null;
  const list = await loadShotList(supabase, render.project_id, render.shot_list_version);
  const shot = list && reviewTimeline(list, render.hook_letter).shots.find((s) => s.id === shotId);
  return shot ? { frame: shot.a, hook: render.hook_letter } : null;
}
