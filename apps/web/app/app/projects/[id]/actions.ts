"use server";

import { revalidatePath } from "next/cache";
import { getVoice } from "@lore/ai";
import { VoiceJobResultSchema } from "@lore/shared";
import { authed, failResult as fail, projectOrThrow, UserError, type ActionResult } from "@/lib/action-helpers";
import { assertNotBrandProject } from "@/lib/brands/guard";
import { enqueueJob } from "@/lib/jobs";
import { loadLatestScript } from "@/lib/script/data";

/**
 * Picks the project's voice. Before the script is approved this only saves the
 * choice. After approval it re-runs just the voice step (and `plan` after it),
 * nothing earlier in the pipeline.
 */
export async function changeVoice(projectIdRaw: string, voiceIdRaw: string): Promise<ActionResult<{ rerun: boolean; voiceError?: string }>> {
  try {
    const supabase = await authed();
    const project = await projectOrThrow(supabase, projectIdRaw);
    await assertNotBrandProject(project.id);
    // One of the listed voices, or the voice the project already uses (a library voice picked in the voice step).
    const voice = getVoice(voiceIdRaw) ?? (voiceIdRaw === project.voiceId ? { id: voiceIdRaw } : undefined);
    if (!voice) throw new UserError("Pick one of the listed voices.");

    const script = await loadLatestScript(supabase, project.id);
    const approved = Boolean(script?.approvedAt);

    const { error } = await supabase
      .from("projects")
      .update({ voice_id: voice.id, ...(approved ? { status: "voicing" as const } : {}) })
      .eq("id", project.id);
    if (error) throw new Error(error.message);

    let voiceError: string | undefined;
    if (approved && script) {
      try {
        await enqueueJob(project.id, "voice", { script_id: script.scriptId, voice_id: voice.id });
      } catch (e) {
        console.error("[voice] could not start the voice step:", e);
        voiceError = "The voice could not be started. Try again.";
      }
    }

    revalidatePath(`/app/projects/${project.id}`);
    return { ok: true, rerun: approved, voiceError };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Plans the shots again from the voice that is already made (nothing earlier re-runs). For when the plan
 * failed, or the user wants another draft.
 */
export async function replan(projectIdRaw: string): Promise<ActionResult<{ planError?: string }>> {
  try {
    const supabase = await authed();
    const project = await projectOrThrow(supabase, projectIdRaw);
    await assertNotBrandProject(project.id);

    const { data: job, error } = await supabase
      .from("jobs")
      .select("result")
      .eq("project_id", project.id)
      .eq("type", "voice")
      .eq("status", "succeeded")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const voice = VoiceJobResultSchema.safeParse(job?.result);
    if (!voice.success) throw new UserError("The voice is not ready yet. Wait for it, then plan the shots.");

    let planError: string | undefined;
    try {
      await enqueueJob(project.id, "plan", { voice_run_id: voice.data.run_id });
    } catch (e) {
      console.error("[plan] could not start the plan step:", e);
      planError = "The shot planning could not be started. Try again.";
    }
    revalidatePath(`/app/projects/${project.id}`);
    return { ok: true, planError };
  } catch (e) {
    return fail(e);
  }
}
