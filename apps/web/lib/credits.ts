import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@lore/shared";

/** The signed-in user's credit balance (profiles.credits). 0 on error. */
export async function getCreditBalance(supabase: SupabaseClient<Database>, userId: string): Promise<number> {
  const { data, error } = await supabase.from("profiles").select("credits").eq("id", userId).maybeSingle();

  if (error) {
    console.error("[credits] balance query failed:", error.message);
    return 0;
  }
  return data?.credits ?? 0;
}
