"use server";

import { revalidatePath } from "next/cache";
import { DEFAULT_CREATOR_SHARE, PARTNER_TERMS_VERSION } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { loadAcceptance, loadCreator, getUser } from "@/lib/creators/session";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Records that this creator accepted this version of the terms, at this revenue share, and said the style is
 * theirs to license. Written with the service role: the table has no insert grant for browsers, so the stored share
 * can only ever be the one the server decided.
 */
export async function acceptTermsAction(raw: { revenueShare: boolean; rights: boolean }): Promise<ActionResult> {
  try {
    if (raw?.revenueShare !== true || raw?.rights !== true) {
      throw new UserError("Tick both boxes to continue.");
    }
    const { supabase, user } = await getUser();
    if (!user) throw new UserError("Please sign in again.");
    const creator = await loadCreator(supabase, user.id);
    if (!creator || creator.status !== "approved") throw new UserError("Your application has not been approved yet.");

    if (!(await loadAcceptance(user.id))) {
      const { error } = await createAdminClient().from("partner_terms_acceptances").insert({
        profile_id: user.id,
        terms_version: PARTNER_TERMS_VERSION,
        revenue_share: DEFAULT_CREATOR_SHARE,
        owns_or_licenses: true,
      });
      // A double click races with itself: the second insert hits the unique key, which means "already accepted".
      if (error && error.code !== "23505") throw new Error(error.message);
    }
    revalidatePath("/creators");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
