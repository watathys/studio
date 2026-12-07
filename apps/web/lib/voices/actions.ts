"use server";

import { MAX_SAVED_VOICES, SavedVoiceSchema, VoiceIdSchema } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { authedUser } from "@/lib/brands/context";

/** "Save": adds a voice to the person's own "Your voices". Saving a voice twice does nothing. */
export async function saveVoice(raw: unknown): Promise<ActionResult> {
  try {
    const voice = SavedVoiceSchema.safeParse(raw);
    if (!voice.success) throw new UserError("That voice could not be saved.");
    const { supabase, user } = await authedUser();

    const { count, error: countError } = await supabase.from("saved_voices").select("voice_id", { count: "exact", head: true });
    if (countError) throw new Error(countError.message);
    if ((count ?? 0) >= MAX_SAVED_VOICES) throw new UserError(`You can save up to ${MAX_SAVED_VOICES} voices. Remove one first.`);

    const { id, publicOwnerId, name, ...rest } = voice.data;
    const { error } = await supabase
      .from("saved_voices")
      .upsert({ user_id: user.id, voice_id: id, public_owner_id: publicOwnerId, name, listing: rest }, { onConflict: "user_id,voice_id", ignoreDuplicates: true });
    if (error) {
      if (error.code === "42P01" || error.code === "PGRST205") throw new UserError("Saving voices is not set up yet. Run the latest database migration.");
      throw new Error(error.message);
    }
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Takes a voice out of "Your voices". */
export async function unsaveVoice(voiceIdRaw: string): Promise<ActionResult> {
  try {
    const id = VoiceIdSchema.safeParse(voiceIdRaw);
    if (!id.success) throw new UserError("That voice could not be removed.");
    const { supabase } = await authedUser();
    const { error } = await supabase.from("saved_voices").delete().eq("voice_id", id.data);
    if (error) throw new Error(error.message);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
