import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { BrandItemSchema, BrandSchema, IdSchema, type Brand, type BrandItem } from "@lore/shared";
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

/** The brand, if the user is a member of it (RLS decides). Asked for once per request, however many places need it. */
export const loadBrandFor = cache(async (supabase: Awaited<ReturnType<typeof createClient>>, brandIdRaw: string): Promise<Brand | null> => {
  const parsed = IdSchema.safeParse(brandIdRaw);
  if (!parsed.success) return null;
  const { data, error } = await supabase.from("brands").select("*").eq("id", parsed.data).maybeSingle();
  if (error) throw new Error(`brand query failed: ${error.message}`);
  return data ? BrandSchema.parse(data) : null;
});

/**
 * What every page of a brand starts from. `brand` is still on its way, so what the user's own client reads can be
 * fetched next to it (RLS returns nothing for somebody else's brand). Anything read with the service role has to wait
 * for `brand` first.
 */
export async function brandPage(params: Promise<{ id: string }>) {
  const { id } = await params;
  if (!IdSchema.safeParse(id).success) notFound();
  const supabase = await createClient();
  const brand = loadBrandFor(supabase, id).then((b) => b ?? notFound());
  return { supabase, brandId: id, brand };
}

/** A brand the user is a member of (RLS decides), or a UserError. Every action starts here: writes go through the service role afterwards. */
export async function brandOrThrow(brandIdRaw: string) {
  const { supabase, user } = await authedUser();
  const brand = await loadBrandFor(supabase, brandIdRaw);
  if (!brand) throw new UserError("That brand was not found.");
  return { supabase, user, brand };
}

/** One of the brand's videos, only if it is in this brand and the user can see the brand. */
export async function itemOrThrow(brandIdRaw: string, itemIdRaw: string): Promise<Awaited<ReturnType<typeof brandOrThrow>> & { item: BrandItem }> {
  const ctx = await brandOrThrow(brandIdRaw);
  const id = IdSchema.safeParse(itemIdRaw);
  if (!id.success) throw new UserError("That video was not found.");
  const { data, error } = await ctx.supabase.from("brand_items").select("*").eq("id", id.data).eq("brand_id", ctx.brand.id).maybeSingle();
  if (error) throw new Error(`video query failed: ${error.message}`);
  if (!data) throw new UserError("That video was not found.");
  return { ...ctx, item: BrandItemSchema.parse(data) };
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
