import { formatUsd, MIN_PAYOUT_CENTS } from "@lore/shared";
import { Card } from "@/components/creators/form-bits";
import { StripeButton } from "@/components/creators/stripe-button";
import { loadDashboard } from "@/lib/creators/dashboard-data";
import { refreshAccountState } from "@/lib/creators/payout-account";
import { requireCreatorWithTerms } from "@/lib/creators/session";

export const metadata = { title: "Earnings · Lore Studio Creators" };
export const dynamic = "force-dynamic";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" });
const month = (period: string) => new Date(`${period}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

const PAYOUT_STATUS = { pending: "On its way", paid: "Paid", failed: "Failed, we will retry" } as const;

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border-2 border-foreground p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-3xl font-black">{value}</dd>
      {hint ? <dd className="mt-1 text-xs text-muted-foreground">{hint}</dd> : null}
    </div>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ stripe?: string }> }) {
  const { supabase, user } = await requireCreatorWithTerms("/creators/dashboard");
  // Back from Stripe: ask Stripe how it went instead of waiting for the webhook.
  if ((await searchParams).stripe) await refreshAccountState(user.id).catch((e) => console.error("[dashboard] refresh failed:", e));
  const d = await loadDashboard(supabase);

  return (
    <>
      <h1 className="text-4xl font-black leading-none tracking-tight">Earnings</h1>

      <dl className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Earned this month" value={formatUsd(d.totals.monthCents)} />
        <Stat label="Waiting to be paid" value={formatUsd(d.totals.accruedCents)} hint={`Paid monthly, from ${formatUsd(MIN_PAYOUT_CENTS)}`} />
        <Stat label="Paid out so far" value={formatUsd(d.totals.paidCents)} />
        <Stat label="Videos in your styles" value={d.totals.videos.toLocaleString("en-US")} />
      </dl>

      <section className="mt-10">
        <h2 className="text-2xl font-black">Payouts</h2>
        <Card className="mt-3">
          {d.account.payoutsEnabled ? (
            <>
              <p className="font-bold">Payouts are set up.</p>
              <p className="mt-1 mb-4 text-muted-foreground">We pay on the 5th of each month for the month before.</p>
              <StripeButton mode="dashboard" label="Open your Stripe dashboard" />
            </>
          ) : (
            <>
              <p className="font-bold">{d.account.started ? "Finish setting up payouts." : "Set up payouts to get paid."}</p>
              <p className="mt-1 mb-4 text-muted-foreground">
                {d.account.started
                  ? "Stripe still needs something from you. Money keeps adding up in the meantime and is paid once you are done."
                  : "Stripe collects your details and bank account. You earn either way; it is only needed to send you the money."}
              </p>
              <StripeButton mode="setup" label={d.account.started ? "Continue with Stripe" : "Set up with Stripe"} />
            </>
          )}
        </Card>

        {d.payouts.length ? (
          <table className="mt-4 w-full text-left text-sm">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-2 font-semibold">For</th>
                <th className="py-2 font-semibold">Amount</th>
                <th className="py-2 font-semibold">Status</th>
                <th className="py-2 font-semibold">Paid on</th>
              </tr>
            </thead>
            <tbody>
              {d.payouts.map((p) => (
                <tr key={p.id} className="border-t">
                  <td className="py-2">{month(p.period)}</td>
                  <td className="py-2 font-semibold">{formatUsd(p.amount_cents)}</td>
                  <td className="py-2">{PAYOUT_STATUS[p.status]}</td>
                  <td className="py-2">{p.paid_at ? day(p.paid_at) : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-4 text-muted-foreground">No payouts yet.</p>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-black">By style</h2>
        {d.styles.length ? (
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-2 font-semibold">Style</th>
                <th className="py-2 font-semibold">Videos</th>
                <th className="py-2 font-semibold">This month</th>
                <th className="py-2 font-semibold">Waiting</th>
                <th className="py-2 font-semibold">Paid</th>
              </tr>
            </thead>
            <tbody>
              {d.styles.map((s) => (
                <tr key={s.style_id} className="border-t">
                  <td className="py-2 font-semibold">{s.style_name}</td>
                  <td className="py-2">{s.videos.toLocaleString("en-US")}</td>
                  <td className="py-2">{formatUsd(s.month_cents)}</td>
                  <td className="py-2">{formatUsd(s.accrued_cents)}</td>
                  <td className="py-2">{formatUsd(s.paid_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-3 text-muted-foreground">No styles yet.</p>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-black">Videos made in your styles</h2>
        <p className="mt-1 text-sm text-muted-foreground">Finished videos only. You never see what they are about or who made them.</p>
        {d.videos.length ? (
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-2 font-semibold">Style</th>
                <th className="py-2 font-semibold">Format</th>
                <th className="py-2 font-semibold">Length</th>
                <th className="py-2 font-semibold">Made</th>
                <th className="py-2 font-semibold">You earned</th>
              </tr>
            </thead>
            <tbody>
              {d.videos.map((v) => (
                <tr key={v.video_id} className="border-t">
                  <td className="py-2 font-semibold">{v.style_name}</td>
                  <td className="py-2 capitalize">{v.format}</td>
                  <td className="py-2">{v.length_s} s</td>
                  <td className="py-2">{day(v.created_at)}</td>
                  <td className="py-2">{formatUsd(v.earned_cents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-3 text-muted-foreground">No finished videos yet.</p>
        )}
      </section>
    </>
  );
}
