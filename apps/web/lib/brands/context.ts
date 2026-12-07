import "server-only";
import { BrandSchema, IdSchema, type Brand } from "@lore/shared";
import { authed, UserError } from "@/lib/action-helpers";
import { createClient } from "@/lib/supabase/server";

/** The signed-in user and a client that sees only what RLS lets them see. */
export async function authedUser() {
  const supabase = await authed();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new UserError("Please sign in again.");
  return { supabase, user };
}

export async function loadBrandFor(supabase: Awaited<ReturnType<typeof createClient>>, brandIdRaw: string): Promise<Brand | null> {
  const parsed = IdSchema.safeParse(brandIdRaw);
  if (!parsed.success) return null;
  const { data, error } = await supabase.from("brands").select("*").eq("id", parsed.data).maybeSingle();
  if (error) throw new Error(`brand query failed: ${error.message}`);
  return data ? BrandSchema.parse(data) : null;
}

/** A brand the user is a member of (RLS decides), or a UserError. Every action starts here: writes go through the service role afterwards. */
export async function brandOrThrow(brandIdRaw: string) {
  const { supabase, user } = await authedUser();
  const brand = await loadBrandFor(supabase, brandIdRaw);
  if (!brand) throw new UserError("That brand was not found.");
  return { supabase, user, brand };
}

/** The user's own workspace (the one made when they signed up). */
export async function workspaceIdFor(supabase: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<string> {
  const { data, error } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("profile_id", userId)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`workspace query failed: ${error.message}`);
  if (!data) throw new UserError("Your account has no workspace yet. Sign out and in again.");
  return data.workspace_id;
}
