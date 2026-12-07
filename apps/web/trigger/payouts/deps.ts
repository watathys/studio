import type { PayoutCandidate, PayoutDeps, PayoutRow } from "@lore/shared";
import type { createServiceClient } from "@lore/worker-render/voice";
import type Stripe from "stripe";

type Db = ReturnType<typeof createServiceClient>;

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

const toRow = (r: { id: string; creator_id: string; period: string; amount_cents: number; currency: string; status: string }): PayoutRow => ({
  id: r.id,
  creatorId: r.creator_id,
  period: r.period,
  amountCents: r.amount_cents,
  currency: r.currency,
  status: r.status as PayoutRow["status"],
});

/** The Stripe group an event is filed under, so one payout's transfer can be found again. */
export const transferGroup = (payoutId: string) => `payout_${payoutId}`;

/** The monthly run's database and Stripe calls (see `runPayouts` in @lore/shared for the logic). */
export function livePayoutDeps(db: Db, stripe: Stripe): PayoutDeps {
  return {
    async listCandidates(): Promise<PayoutCandidate[]> {
      const owed = await db.rpc("creators_owed");
      if (owed.error) return fail("creators_owed failed", owed.error);
      const ids = owed.data ?? [];
      if (!ids.length) return [];

      const [creators, accounts] = await Promise.all([
        db.from("creator_profiles").select("profile_id, status").in("profile_id", ids),
        db.from("creator_payout_accounts").select("profile_id, stripe_account_id, payouts_enabled").in("profile_id", ids),
      ]);
      if (creators.error) return fail("creator query failed", creators.error);
      if (accounts.error) return fail("payout account query failed", accounts.error);

      const accountOf = new Map((accounts.data ?? []).map((a) => [a.profile_id, a]));
      // Only approved creators are paid. A suspended creator's money waits until a person decides.
      return (creators.data ?? [])
        .filter((c) => c.status === "approved")
        .map((c) => ({
          creatorId: c.profile_id,
          stripeAccountId: accountOf.get(c.profile_id)?.stripe_account_id ?? null,
          payoutsEnabled: accountOf.get(c.profile_id)?.payouts_enabled ?? false,
        }));
    },

    async createPayout(creatorId, period, minCents) {
      const r = await db.rpc("create_creator_payout", { p_creator: creatorId, p_period: period, p_min_cents: minCents });
      if (r.error) return fail("create_creator_payout failed", r.error);
      const row = r.data?.[0];
      return row ? toRow(row) : null;
    },

    async listUnpaid(creatorId) {
      const r = await db
        .from("creator_payouts")
        .select("id, creator_id, period, amount_cents, currency, status")
        .eq("creator_id", creatorId)
        .in("status", ["pending", "failed"])
        .order("period");
      if (r.error) return fail("payout query failed", r.error);
      return (r.data ?? []).map(toRow);
    },

    async findTransfer(payoutId) {
      const list = await stripe.transfers.list({ transfer_group: transferGroup(payoutId), limit: 10 });
      return list.data.find((t) => !t.reversed)?.id ?? null;
    },

    async transfer({ payoutId, accountId, amountCents, currency, period }) {
      const t = await stripe.transfers.create(
        {
          amount: amountCents,
          currency,
          destination: accountId,
          transfer_group: transferGroup(payoutId),
          description: `Lore Studio creator earnings for ${period.slice(0, 7)}`,
          metadata: { payout_id: payoutId, period },
        },
        { idempotencyKey: `payout-${payoutId}` },
      );
      return t.id;
    },

    async finish(payoutId, transferId) {
      const r = await db.rpc("finish_creator_payout", { p_payout: payoutId, p_transfer_id: transferId });
      if (r.error) return fail("finish_creator_payout failed", r.error);
    },

    async fail(payoutId, error) {
      const r = await db.from("creator_payouts").update({ status: "failed", error }).eq("id", payoutId).neq("status", "paid");
      if (r.error) return fail("could not mark the payout failed", r.error);
    },
  };
}
