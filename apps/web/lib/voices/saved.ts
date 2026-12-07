import "server-only";
import type { VoiceListing } from "@lore/ai";
import { SavedVoiceSchema } from "@lore/shared";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** The voices this person saved, newest first. RLS limits the rows to their own. */
export async function listSavedVoices(supabase: Supabase): Promise<VoiceListing[]> {
  const { data, error } = await supabase
    .from("saved_voices")
    .select("voice_id, public_owner_id, name, listing")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    // Until the saved_voices migration has been run, the list is simply empty.
    if (error.code === "42P01" || error.code === "PGRST205") return [];
    throw new Error(`saved voices query failed: ${error.message}`);
  }
  return data.flatMap((row) => {
    const parsed = SavedVoiceSchema.safeParse({ ...(row.listing as object), id: row.voice_id, publicOwnerId: row.public_owner_id, name: row.name });
    return parsed.success ? [{ ...parsed.data, inAccount: false } satisfies VoiceListing] : [];
  });
}
