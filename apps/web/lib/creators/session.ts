import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { notFound, redirect } from "next/navigation";
import {
  CreatorProfileSchema,
  PARTNER_TERMS_VERSION,
  PartnerTermsAcceptanceSchema,
  type CreatorProfile,
  type Database,
  type PartnerTermsAcceptance,
} from "@lore/shared";
import { UserError } from "@/lib/action-helpers";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type Db = SupabaseClient<Database>;

const CREATOR_COLUMNS =
  "profile_id, handle, public_name, bio, links, pitch, portfolio_url, status, review_note, reviewed_at, created_at, updated_at";

/** The signed-in user (verified with Supabase, not just read from the cookie), or null. */
export async function getUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

/** Pages: send signed-out visitors to the login page and bring them back here afterwards. */
export async function requireUser(next: string) {
  const { supabase, user } = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return { supabase, user };
}

/** The user's own creator profile (RLS: only their own row is visible), or null if they never applied. */
export async function loadCreator(supabase: Db, userId: string): Promise<CreatorProfile | null> {
  const { data, error } = await supabase
    .from("creator_profiles")
    .select(CREATOR_COLUMNS)
    .eq("profile_id", userId)
    .maybeSingle();
  if (error) throw new Error(`creator profile query failed: ${error.message}`);
  if (!data) return null;
  return CreatorProfileSchema.parse(data);
}

/** Who has accepted which terms. Written only with the service role, so read it the same way. */
export async function loadAcceptance(
  profileId: string,
  version: string = PARTNER_TERMS_VERSION,
): Promise<PartnerTermsAcceptance | null> {
  const { data, error } = await createAdminClient()
    .from("partner_terms_acceptances")
    .select("id, profile_id, terms_version, revenue_share, owns_or_licenses, accepted_at")
    .eq("profile_id", profileId)
    .eq("terms_version", version)
    .maybeSingle();
  if (error) throw new Error(`terms query failed: ${error.message}`);
  return data ? PartnerTermsAcceptanceSchema.parse(data) : null;
}

/** Page guard for the creator area: signed in, applied, and approved. Other states get their own page. */
export async function requireApprovedCreator(next: string) {
  const { supabase, user } = await requireUser(next);
  const creator = await loadCreator(supabase, user.id);
  if (!creator) redirect("/creators/apply");
  if (creator.status !== "approved") redirect("/creators");
  return { supabase, user, creator };
}

/** Page guard for creators who may upload: approved AND accepted the current terms. */
export async function requireCreatorWithTerms(next: string) {
  const ctx = await requireApprovedCreator(next);
  const acceptance = await loadAcceptance(ctx.user.id);
  if (!acceptance) redirect("/creators/terms");
  return { ...ctx, acceptance };
}

/**
 * Is this user a reviewer? `profiles.is_admin` is set by hand in the SQL editor. Read with the service role so the
 * answer never depends on column grants; the user id comes from the verified session.
 */
export async function isAdmin(userId: string): Promise<boolean> {
  const { data, error } = await createAdminClient().from("profiles").select("is_admin").eq("id", userId).maybeSingle();
  if (error) throw new Error(`admin check failed: ${error.message}`);
  return data?.is_admin === true;
}

/** Page guard for the review queue. Anyone else gets a plain 404 so the queue's existence is not advertised. */
export async function requireAdminPage() {
  const { user } = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent("/creators/review")}`);
  if (!(await isAdmin(user.id))) notFound();
  return { user };
}

/** Action guard: throws instead of redirecting. */
export async function requireAdminAction() {
  const { user } = await getUser();
  if (!user || !(await isAdmin(user.id))) throw new UserError("Not allowed.");
  return { user };
}
