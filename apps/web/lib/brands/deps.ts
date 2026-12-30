import "server-only";
import { recommendVoice } from "@lore/ai";
import { brandAi, brandStores, readPublicPage, tokenRefresher, type GenerateDeps, type RetryDeps, type ReviewDeps } from "@lore/brand";
import { getSocialEnv, getTriggerEnv } from "@lore/shared/env";
import { tasks } from "@trigger.dev/sdk";
import { createAdminClient } from "@/lib/supabase/admin";
import { enqueueJob } from "@/lib/jobs";

/** Stores for brand actions, on the service role (the action has already checked who is asking). */
export function brandDeps(): { db: ReturnType<typeof createAdminClient>; stores: ReturnType<typeof brandStores> } {
  const db = createAdminClient();
  return { db, stores: brandStores(db, tokenRefresher(getSocialEnv())) };
}

/** Starts the voice step the way the script page does when a person approves a script. */
export const startVoice = async (projectId: string, scriptId: string, voiceId: string): Promise<void> => {
  await enqueueJob(projectId, "voice", { script_id: scriptId, voice_id: voiceId });
};

const FINAL_SIZE = "1080x1920";

async function trigger(task: "pipeline" | "final" | "spec-ad", payload: Record<string, unknown>): Promise<void> {
  getTriggerEnv(); // fail fast, naming the missing variable
  await tasks.trigger(task, payload);
}

/** Plans the pictures for a recorded voice, then draws them: the same hand-over the voice step makes. */
async function startPlan(projectId: string, voiceRunId: string): Promise<void> {
  const db = createAdminClient();
  const { data: job, error } = await db.from("jobs").insert({ project_id: projectId, type: "plan", payload: { voice_run_id: voiceRunId } }).select("id").single();
  if (error || !job) throw new Error(`could not add the plan job: ${error?.message}`);
  try {
    await trigger("pipeline", { projectId, planJobId: job.id });
  } catch (e) {
    await db.from("jobs").update({ status: "failed", result: { error: "could not start planning" }, finished_at: new Date().toISOString() }).eq("id", job.id);
    throw e;
  }
}

/** Films the product and plans a spec ad, then draws it. */
const startSpecAd = (projectId: string): Promise<void> => trigger("spec-ad", { projectId });

/** What "Generate video" needs. */
export const generateDeps = (): GenerateDeps => ({ store: brandDeps().stores.video, startVoice, startSpecAd, recommendVoice: ({ itemId }) => recommendVoiceFor(itemId), check: (input) => brandAi().check(input, { readPage: readPublicPage }) });

/** What "Regenerate" and "Make the final" need. */
export const reviewDeps = (): ReviewDeps => ({
  store: brandDeps().stores.video,
  startRevise: async (projectId, version, noteIds) => {
    await enqueueJob(projectId, "revise", { shot_list_version: version, note_ids: noteIds });
  },
  startFinal: (projectId, hook) => trigger("final", { projectId, resolution: FINAL_SIZE, hooks: [hook] }),
});

/** What "Try again" needs. */
export const retryDeps = (): RetryDeps => ({ store: brandDeps().stores.video, startVoice, startSpecAd, startPlan, startDraft: (projectId) => trigger("pipeline", { projectId }) });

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
