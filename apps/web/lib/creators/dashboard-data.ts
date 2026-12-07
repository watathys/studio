import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CreatorEarningsByStyleSchema,
  CreatorPayoutSchema,
  CreatorStyleVideoSchema,
  type CreatorEarningsByStyle,
  type CreatorPayout,
  type CreatorStyleVideo,
  type Database,
} from "@lore/shared";

type Db = SupabaseClient<Database>;

export type PayoutAccountState = { started: boolean; detailsSubmitted: boolean; payoutsEnabled: boolean };

export type Dashboard = {
  account: PayoutAccountState;
  styles: CreatorEarningsByStyle[];
  totals: { accruedCents: number; paidCents: number; monthCents: number; videos: number };
  payouts: CreatorPayout[];
  videos: CreatorStyleVideo[];
};

/** Everything the creator dashboard shows, read with the creator's own session so RLS keeps it theirs. */
export async function loadDashboard(supabase: Db): Promise<Dashboard> {
  const [account, styles, payouts, videos] = await Promise.all([
    supabase.from("creator_payout_accounts").select("details_submitted, payouts_enabled").maybeSingle(),
    supabase
      .from("creator_earnings_by_style")
      .select("style_id, style_name, videos, credits, accrued_cents, paid_cents, month_cents")
      .order("style_name"),
    supabase
      .from("creator_payouts")
      .select("id, creator_id, period, amount_cents, currency, status, stripe_transfer_id, error, created_at, paid_at")
      .order("period", { ascending: false })
      .limit(24),
    supabase
      .from("creator_style_videos")
      .select("video_id, style_id, style_name, format, length_s, status, created_at, earned_cents")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  for (const r of [account, styles, payouts, videos]) if (r.error) throw new Error(`dashboard query failed: ${r.error.message}`);

  const styleRows = CreatorEarningsByStyleSchema.array().parse(styles.data);
  const sum = (f: (s: CreatorEarningsByStyle) => number) => styleRows.reduce((n, s) => n + f(s), 0);
  return {
    account: {
      started: Boolean(account.data),
      detailsSubmitted: account.data?.details_submitted ?? false,
      payoutsEnabled: account.data?.payouts_enabled ?? false,
    },
    styles: styleRows,
    totals: {
      accruedCents: sum((s) => s.accrued_cents),
      paidCents: sum((s) => s.paid_cents),
      monthCents: sum((s) => s.month_cents),
      videos: sum((s) => s.videos),
    },
    payouts: CreatorPayoutSchema.array().parse(payouts.data),
    videos: CreatorStyleVideoSchema.array().parse(videos.data),
  };
}
