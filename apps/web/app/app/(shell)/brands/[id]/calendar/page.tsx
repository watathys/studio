import Link from "next/link";
import { localDate } from "@lore/brand";
import { PLATFORM_LABELS } from "@lore/shared";
import { getPublishEnv } from "@lore/shared/env";
import { PageHeader } from "@/components/app/page-header";
import { DryRunNote } from "@/components/brands/accounts-panel";
import { CalendarBoard } from "@/components/brands/calendar/calendar-board";
import { loadCalendar } from "@/lib/brands/calendar";
import { brandPage } from "@/lib/brands/context";
import { loadAccounts, type AccountView } from "@/lib/social/accounts";

export const metadata = { title: "Calendar · Lore Studio" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ video?: string }> };

/** Finished videos and the days they go out. */
export default async function CalendarPage({ params, searchParams }: Props) {
  const [{ supabase, brandId, brand: loading }, query] = await Promise.all([brandPage(params), searchParams]);
  const [brand, videos, accounts] = await Promise.all([loading, loadCalendar(supabase, brandId), loadAccounts(supabase, brandId)]);
  const isDryRun = getPublishEnv().PUBLISH_ADAPTER === "dry-run";

  return (
    <>
      <PageHeader title="Calendar" description="Pick the day each finished video goes out." />
      <div className="mb-8 space-y-4">
        <Accounts accounts={accounts} href={`/app/brands/${brand.id}/settings#accounts`} />
        {isDryRun && accounts.some((a) => a.state === "connected") ? <DryRunNote /> : null}
      </div>
      <CalendarBoard
        brandId={brand.id}
        videos={videos}
        accounts={accounts}
        timeZone={brand.timezone}
        postTime={brand.post_time}
        today={localDate(new Date(), brand.timezone)}
        initialId={videos.find((v) => v.item.id === query.video)?.item.id ?? null}
      />
    </>
  );
}

function Accounts({ accounts, href }: { accounts: readonly AccountView[]; href: string }) {
  const connected = accounts.flatMap((a) => (a.state === "connected" ? [a] : []));
  const expired = accounts.filter((a) => a.state === "expired");
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px]">
      {connected.map((a) => (
        <span key={a.platform} className="text-ink-secondary">
          <span className="font-medium text-ink">{PLATFORM_LABELS[a.platform]}</span> @{a.handle}
        </span>
      ))}
      {expired.map((a) => (
        <span key={a.platform} className="font-medium text-risk-caution">
          {PLATFORM_LABELS[a.platform]} needs a new sign-in
        </span>
      ))}
      {connected.length || expired.length ? null : <span className="text-ink-secondary">Connect Instagram, TikTok or YouTube and videos post by themselves on their day.</span>}
      <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline">
        {connected.length || expired.length ? "Manage accounts" : "Connect accounts"}
      </Link>
    </div>
  );
}
