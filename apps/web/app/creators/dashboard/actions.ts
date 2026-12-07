"use server";

import { getAppUrlEnv } from "@lore/shared/env";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { stripeAccountId } from "@/lib/creators/payout-account";
import { getUser, loadAcceptance, loadCreator } from "@/lib/creators/session";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

async function approvedCreatorId() {
  const { supabase, user } = await getUser();
  if (!user) throw new UserError("Please sign in again.");
  const creator = await loadCreator(supabase, user.id);
  if (!creator || creator.status !== "approved") throw new UserError("Your application has not been approved yet.");
  if (!(await loadAcceptance(user.id))) throw new UserError("Accept the partner terms first.");
  return user.id;
}

/**
 * Starts (or continues) getting paid: makes the creator's Stripe Express account the first time, then returns a
 * one-time Stripe page where they give their details and bank. Safe to call again to finish an unfinished setup.
 */
export async function startPayoutSetupAction(): Promise<ActionResult<{ url: string }>> {
  try {
    const profileId = await approvedCreatorId();
    const stripe = getStripe();
    const appUrl = getAppUrlEnv().APP_URL.replace(/\/$/, "");

    let accountId = await stripeAccountId(profileId);
    if (!accountId) {
      // The idempotency key makes a double click return the SAME Stripe account instead of making two.
      const account = await stripe.accounts.create(
        {
          type: "express",
          business_type: "individual",
          capabilities: { transfers: { requested: true } },
          metadata: { profile_id: profileId },
        },
        { idempotencyKey: `creator-account-${profileId}` },
      );
      const { error } = await createAdminClient()
        .from("creator_payout_accounts")
        .upsert({ profile_id: profileId, stripe_account_id: account.id }, { onConflict: "profile_id", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
      accountId = (await stripeAccountId(profileId)) ?? account.id;
    }

    const link = await stripe.accountLinks.create({
      account: accountId,
      type: "account_onboarding",
      return_url: `${appUrl}/creators/dashboard?stripe=return`,
      refresh_url: `${appUrl}/creators/dashboard?stripe=refresh`,
    });
    return { ok: true, url: link.url };
  } catch (e) {
    return fail(e);
  }
}

/** A one-time link into the creator's own Stripe dashboard (payout history, bank details). */
export async function openStripeDashboardAction(): Promise<ActionResult<{ url: string }>> {
  try {
    const profileId = await approvedCreatorId();
    const accountId = await stripeAccountId(profileId);
    if (!accountId) throw new UserError("Set up payouts first.");
    const link = await getStripe().accounts.createLoginLink(accountId);
    return { ok: true, url: link.url };
  } catch (e) {
    return fail(e);
  }
}
