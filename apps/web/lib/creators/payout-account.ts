import "server-only";
import { accountState } from "@lore/shared";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/** The creator's Stripe account id (never sent to the browser), or null if they have not started. */
export async function stripeAccountId(profileId: string): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("creator_payout_accounts")
    .select("stripe_account_id")
    .eq("profile_id", profileId)
    .maybeSingle();
  if (error) throw new Error(`payout account query failed: ${error.message}`);
  return data?.stripe_account_id ?? null;
}

/** Copies what Stripe says about an account onto our row. Used by the webhook and when the creator comes back from onboarding. */
export async function saveAccountState(account: Stripe.Account): Promise<void> {
  const { error } = await createAdminClient()
    .from("creator_payout_accounts")
    .update(accountState(account))
    .eq("stripe_account_id", account.id);
  if (error) throw new Error(`payout account update failed: ${error.message}`);
}

/** Asks Stripe for the account's current state and saves it. */
export async function refreshAccountState(profileId: string): Promise<void> {
  const id = await stripeAccountId(profileId);
  if (id) await saveAccountState(await getStripe().accounts.retrieve(id));
}
