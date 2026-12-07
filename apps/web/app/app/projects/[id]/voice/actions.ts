"use server";

import { revalidatePath } from "next/cache";
import { ensureVoiceUsable, VoiceUnavailableError } from "@lore/ai";
import { VoicePickSchema } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { enqueueJob } from "@/lib/jobs";
import { loadHooks } from "@/lib/script/data";
import { draftProjectOrThrow } from "@/lib/wizard/guard";

/**
 * "Generate": locks the script, makes the chosen voice usable and starts the voice job (one video per hook the person
 * wrote, 1 to 5). Everything after the voice (plan, sound, render, checks) follows by itself.
 *
 * Nothing is locked until the voice is usable, so a failure here leaves the video editable.
 */
export async function generateVideo(projectIdRaw: string, voiceRaw: unknown): Promise<ActionResult<{ voiceError?: string }>> {
  try {
    const voice = VoicePickSchema.safeParse(voiceRaw);
    if (!voice.success) throw new UserError("Pick a voice first.");

    const { supabase, project, script } = await draftProjectOrThrow(projectIdRaw);
    if (!project.idea.trim()) throw new UserError("Say what the video is about first.");
    if (!script || script.lines.length === 0) throw new UserError("Write the script first.");
    if (!project.styleVersionId) throw new UserError("Pick a style first.");
    const hooks = await loadHooks(supabase, project.id);
    if (hooks.length === 0) throw new UserError("Add at least one hook first.");

    try {
      await ensureVoiceUsable({ id: voice.data.id, publicOwnerId: voice.data.publicOwnerId, name: voice.data.name });
    } catch (e) {
      if (e instanceof VoiceUnavailableError) throw new UserError(e.message);
      throw e;
    }

    // Locks the script. Only an unapproved script matches, so a double click cannot start two voice jobs.
    const { data: locked, error: lockError } = await supabase
      .from("scripts")
      .update({ approved_at: new Date().toISOString() })
      .eq("id", script.scriptId)
      .is("approved_at", null)
      .select("id");
    if (lockError) throw new Error(lockError.message);
    if (!locked?.length) throw new UserError("This video is already being made.");

    const { error: projectError } = await supabase.from("projects").update({ voice_id: voice.data.id, status: "voicing" }).eq("id", project.id);
    if (projectError) throw new Error(projectError.message);
    revalidatePath(`/app/projects/${project.id}`, "layout");

    try {
      await enqueueJob(project.id, "voice", { script_id: script.scriptId, voice_id: voice.data.id });
    } catch (e) {
      console.error("[voice] could not start the voice step:", e);
      return { ok: true, voiceError: "The video is set up, but the voice could not be started. Retry it from the next page." };
    }
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
