import { logger, schedules } from "@trigger.dev/sdk";
import { previousMonthPeriod, runPayouts } from "@lore/shared";
import { getCreditValueEnv, getStripeSecretEnv } from "@lore/shared/env";
import { createServiceClient } from "@lore/worker-render/voice";
import Stripe from "stripe";
import { livePayoutDeps } from "./payouts/deps";

async function accrue(db: ReturnType<typeof createServiceClient>) {
  const { CREDIT_VALUE_CENTS } = getCreditValueEnv();
  const r = await db.rpc("accrue_style_earnings", { p_credit_value_cents: CREDIT_VALUE_CENTS });
  if (r.error) throw new Error(`accrue_style_earnings failed: ${r.error.message}`);
  return r.data ?? 0;
}

/**
 * Every hour: turns new credit spending on projects made in a creator's style into earnings. Each credit-ledger row
 * is counted once, so running it twice (or late) changes nothing.
 */
export const accrueEarningsTask = schedules.task({
  id: "accrue-style-earnings",
  cron: "7 * * * *",
  retry: { maxAttempts: 3, minTimeoutInMs: 5_000, maxTimeoutInMs: 60_000, factor: 2 },
  run: async () => {
    const accrued = await accrue(createServiceClient());
    logger.info("style earnings accrued", { rows: accrued });
    return { accrued };
  },
});

/**
 * The 5th of every month, 09:00 UTC: pays creators for the month before through Stripe Connect.
 * Safe to run again: a creator's payout for a month exists once, paid ones are never sent twice, failed ones are
 * retried. Creators who have not finished Stripe setup are skipped and keep earning; their money is paid when they do.
 */
export const monthlyPayoutsTask = schedules.task({
  id: "monthly-creator-payouts",
  cron: "0 9 5 * *",
  retry: { maxAttempts: 2, minTimeoutInMs: 30_000, maxTimeoutInMs: 300_000, factor: 2 },
  maxDuration: 1800,
  run: async () => {
    const db = createServiceClient();
    const stripe = new Stripe(getStripeSecretEnv().STRIPE_SECRET_KEY);

    // Count everything up to now first, so last month's last hours are in this payout.
    await accrue(db);
    const summary = await runPayouts(livePayoutDeps(db, stripe), previousMonthPeriod(new Date()));

    logger.info("creator payouts", {
      period: summary.period,
      paid: summary.paid.length,
      failed: summary.failed.length,
      waiting: summary.waiting.length,
    });
    if (summary.failed.length) logger.error("some creator payouts failed and will be retried", { failed: summary.failed });
    return summary;
  },
});
