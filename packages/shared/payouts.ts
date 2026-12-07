import { MIN_PAYOUT_CENTS } from "./schemas/creators";

/** A creator who may have money waiting: their Stripe account, as last reported by Stripe. */
export type PayoutCandidate = {
  creatorId: string;
  stripeAccountId: string | null;
  payoutsEnabled: boolean;
};

/** A payout row (`creator_payouts`). */
export type PayoutRow = {
  id: string;
  creatorId: string;
  period: string;
  amountCents: number;
  currency: string;
  status: "pending" | "paid" | "failed";
};

/** Everything the monthly run touches outside itself. The Trigger task wires these to Supabase and Stripe. */
export interface PayoutDeps {
  /** Approved creators with unpaid earnings or an unpaid payout. */
  listCandidates(): Promise<PayoutCandidate[]>;
  /** `create_creator_payout`: locks the creator's unpaid earnings into this month's payout; returns the existing row on a retry and null when under the minimum. */
  createPayout(creatorId: string, period: string, minCents: number): Promise<PayoutRow | null>;
  /** Payouts from earlier months that never got paid (pending or failed). */
  listUnpaid(creatorId: string): Promise<PayoutRow[]>;
  /** A transfer already made for this payout (looked up at Stripe), so a crash between "money sent" and "marked paid" never pays twice. */
  findTransfer(payoutId: string): Promise<string | null>;
  /** Sends the money. Must use an idempotency key derived from the payout id. Returns the transfer id. */
  transfer(args: { payoutId: string; accountId: string; amountCents: number; currency: string; period: string }): Promise<string>;
  finish(payoutId: string, transferId: string): Promise<void>;
  fail(payoutId: string, error: string): Promise<void>;
}

export type PayoutRunSummary = {
  period: string;
  paid: { payoutId: string; creatorId: string; amountCents: number }[];
  failed: { payoutId: string; creatorId: string; error: string }[];
  /** Creators with earnings who cannot be paid yet (no Stripe account or payouts not enabled). Their money carries over. */
  waiting: string[];
};

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 900);

/**
 * The monthly payout run for `period` (`YYYY-MM-01`, the month just ended). Safe to run twice: a creator's payout
 * for a month exists once, a paid payout is never sent again, and a failed one is retried.
 *
 * Creators whose Stripe account cannot receive money yet get no payout row at all, so their earnings simply stay
 * unpaid and are included next month.
 */
export async function runPayouts(
  deps: PayoutDeps,
  period: string,
  minCents: number = MIN_PAYOUT_CENTS,
): Promise<PayoutRunSummary> {
  const summary: PayoutRunSummary = { period, paid: [], failed: [], waiting: [] };

  for (const c of await deps.listCandidates()) {
    if (!c.stripeAccountId || !c.payoutsEnabled) {
      summary.waiting.push(c.creatorId);
      continue;
    }
    try {
      const todo = new Map<string, PayoutRow>();
      for (const p of await deps.listUnpaid(c.creatorId)) todo.set(p.id, p);
      const current = await deps.createPayout(c.creatorId, period, minCents);
      if (current) todo.set(current.id, current);

      // Oldest month first.
      for (const p of [...todo.values()].sort((a, b) => a.period.localeCompare(b.period))) {
        if (p.status === "paid") continue;
        try {
          const transferId =
            (await deps.findTransfer(p.id)) ??
            (await deps.transfer({
              payoutId: p.id,
              accountId: c.stripeAccountId,
              amountCents: p.amountCents,
              currency: p.currency,
              period: p.period,
            }));
          await deps.finish(p.id, transferId);
          summary.paid.push({ payoutId: p.id, creatorId: c.creatorId, amountCents: p.amountCents });
        } catch (e) {
          const error = message(e);
          await deps.fail(p.id, error).catch(() => undefined);
          summary.failed.push({ payoutId: p.id, creatorId: c.creatorId, error });
        }
      }
    } catch (e) {
      // One creator's problem (say a database error creating their payout) never stops everyone else's money.
      console.error(`[payouts] creator ${c.creatorId} skipped:`, message(e));
      summary.failed.push({ payoutId: "", creatorId: c.creatorId, error: message(e) });
    }
  }
  return summary;
}

/** The parts of a Stripe account we look at (a Stripe `Account` fits). */
export type StripeAccountLike = {
  details_submitted?: boolean | null;
  payouts_enabled?: boolean | null;
  capabilities?: { transfers?: string | null } | null;
};

/**
 * Can we send this creator money? Both must hold: they can receive payouts to a bank, AND the `transfers`
 * capability (what lets us move money to them) is active. Anything unknown counts as no.
 */
export function accountState(a: StripeAccountLike): { details_submitted: boolean; payouts_enabled: boolean } {
  return {
    details_submitted: a.details_submitted === true,
    payouts_enabled: a.payouts_enabled === true && a.capabilities?.transfers === "active",
  };
}
