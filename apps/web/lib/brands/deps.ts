import "server-only";
import { recommendVoice } from "@lore/ai";
import { brandAi, brandStores } from "@lore/brand";
import { createAdminClient } from "@/lib/supabase/admin";
import { enqueueJob } from "@/lib/jobs";

/** Stores and helpers for brand actions, on the service role (the action has already checked who is asking). */
export function brandDeps() {
  const db = createAdminClient();
  const stores = brandStores(db);
  return { db, stores, ai: brandAi() };
}

/** Starts the voice step the way the script page does when a person approves a script. */
export const startVoice = async (projectId: string, scriptId: string, voiceId: string): Promise<void> => {
  await enqueueJob(projectId, "voice", { script_id: scriptId, voice_id: voiceId });
};

/** The voice for a brand video when the brand has not picked one: the same recommendation a normal project gets. */
export async function recommendVoiceFor(itemId: string): Promise<string> {
  const db = createAdminClient();
  const { data: item } = await db.from("brand_items").select("project_id, kind").eq("id", itemId).maybeSingle();
  const { data: project } = item?.project_id
    ? await db.from("projects").select("format, idea, style_version_id").eq("id", item.project_id).maybeSingle()
    : { data: null };
  if (!project) return recommendVoice({ format: "brand", styleSlug: "default", idea: "" }).pick.id;
  let styleSlug = "default";
  if (project.style_version_id) {
    const { data: v } = await db.from("style_versions").select("style_id").eq("id", project.style_version_id).maybeSingle();
    const { data: s } = v ? await db.from("styles").select("slug").eq("id", v.style_id).maybeSingle() : { data: null };
    if (s) styleSlug = s.slug;
  }
  return recommendVoice({ format: project.format, styleSlug, idea: project.idea }).pick.id;
}
