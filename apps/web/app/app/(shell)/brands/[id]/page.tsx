import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { CONTENT_KIND_LABELS, isLaunched, launchSteps, STEP_PROMISE, type BrandItem, type LaunchStep } from "@lore/shared";
import { PageHeader, Panel } from "@/components/app/page-header";
import { monthLabel, number, sourceLabel } from "@/components/brands/format";
import { LaunchTrack } from "@/components/brands/launch-track";
import { RunButton } from "@/components/brands/run-button";
import { StatusChip } from "@/components/brands/status-chip";
import { Button } from "@/components/ui/button";
import { loadBrandFor } from "@/lib/brands/context";
import { loadAccount, loadBriefs, loadItems, loadJobs, loadReports } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";
import { writeBriefAgain } from "./brief/actions";
import { makeThisWeek, planCalendar } from "./calendar/actions";

export const metadata = { title: "Overview · Lore Studio" };

const DAY = 86_400_000;
const COMING_UP = 6;
const WAITING: ReadonlySet<BrandItem["status"]> = new Set(["in_review", "needs_attention", "failed"]);

type Brand = NonNullable<Awaited<ReturnType<typeof loadBrandFor>>>;

/** Where this business is: the launch track until it is posting, then what needs you and what goes out next. */
export default async function BrandOverview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const brand = await loadBrandFor(supabase, id);
  if (!brand) notFound();

  const [briefs, items, reports, jobs, account] = await Promise.all([
    loadBriefs(supabase, brand.id),
    loadItems(supabase, brand.id),
    loadReports(supabase, brand.id),
    loadJobs(supabase, brand.id),
    loadAccount(supabase, brand.social_account_id),
  ]);

  const approved = briefs.find((b) => b.status === "approved") ?? null;
  const draft = briefs[0]?.status === "draft" ? briefs[0] : null;
  const steps = launchSteps({ brand, hasApprovedBrief: Boolean(approved), items, reportCount: reports.length });
  const launched = isLaunched(steps);
  const current = steps.find((s) => s.state === "current") ?? null;

  const now = Date.now();
  const waiting = items.filter((i) => WAITING.has(i.status));
  const upcoming = items.filter((i) => i.status !== "skipped" && i.status !== "posted" && Date.parse(i.scheduled_for) >= now - DAY).slice(0, COMING_UP);
  const thisMonth = items.filter((i) => i.status !== "skipped" && Date.parse(i.scheduled_for) >= now && Date.parse(i.scheduled_for) < now + 30 * DAY);
  const posted = items.filter((i) => i.status === "posted").length;
  const latest = reports[0] ?? null;
  const base = `/app/brands/${brand.id}`;

  const postingLine = account
    ? brand.auto_post
      ? `Posting ${brand.posts_per_week} a week to @${account.handle}`
      : `Connected to @${account.handle}, auto-post is off`
    : "Instagram not connected yet";

  return (
    <div className="max-w-5xl space-y-8">
      <PageHeader
        title={brand.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-[13px] text-ink-muted">{sourceLabel(brand)}</span>
            <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-secondary">
              <span className={`size-1.5 rounded-full ${account && brand.auto_post ? "bg-risk-safe" : "bg-ink-faint"}`} aria-hidden />
              {postingLine}
            </span>
          </span>
        }
        actions={
          waiting.length ? (
            <Button asChild>
              <Link href={`${base}/queue`}>
                Review {waiting.length} {waiting.length === 1 ? "video" : "videos"}
                <ArrowRight />
              </Link>
            </Button>
          ) : null
        }
      />

      {!launched && current ? (
        <LaunchTrack steps={steps} next={<NextStep step={current} brand={brand} base={base} hasDraft={Boolean(draft)} isReading={jobs.active.some((j) => j.kind === "brief")} waiting={waiting.length} hasAccount={Boolean(account)} />} />
      ) : null}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Next 30 days" value={thisMonth.length} hint="videos on the calendar" />
        <Stat label="Waiting for you" value={waiting.length} hint={waiting.length ? "in the queue" : "nothing to approve"} tone={waiting.length ? "accent" : undefined} />
        <Stat label="Scheduled" value={items.filter((i) => i.status === "scheduled").length} hint="made and ready to post" />
        <Stat label="Posted" value={posted} hint="so far" />
      </dl>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-[15px] font-semibold text-ink">Coming up</h2>
            <Link href={`${base}/calendar`} className="text-sm font-medium text-accent hover:underline">
              Open calendar
            </Link>
          </div>
          {upcoming.length ? (
            <ul className="mt-4 divide-y divide-border-subtle">
              {upcoming.map((item) => (
                <li key={item.id}>
                  <Link href={`${base}/calendar#item-${item.id}`} className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 transition-colors hover:bg-canvas-subtle">
                    <DateBlock iso={item.scheduled_for} timeZone={brand.timezone} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium text-ink">{item.title}</p>
                      <p className="truncate text-[13px] text-ink-muted">{CONTENT_KIND_LABELS[item.kind]}</p>
                    </div>
                    <StatusChip status={item.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-[15px] text-ink-secondary">
              {approved ? "Nothing planned yet. Plan the next 30 days and the ideas show up here." : "Your calendar is planned from the Brand Brief, once you approve it."}
            </p>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-[15px] font-semibold text-ink">Latest report</h2>
              <Link href={`${base}/reports`} className="text-sm font-medium text-accent hover:underline">
                All reports
              </Link>
            </div>
            {latest ? (
              <div className="mt-3">
                <p className="text-[13px] text-ink-muted">{monthLabel(latest.period)}</p>
                {latest.narrative ? <p className="mt-1 font-serif text-xl leading-snug text-ink">{latest.narrative.headline}</p> : null}
                <p className="mt-3 text-sm text-ink-secondary">
                  {number(latest.stats.views)} views from {latest.stats.posted} {latest.stats.posted === 1 ? "post" : "posts"}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-[15px] text-ink-secondary">Your first report arrives on the 2nd of the month after your first post: views, your best hooks, and what to make next.</p>
            )}
          </Panel>

          <Panel>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-[15px] font-semibold text-ink">Brand Brief</h2>
              <Link href={`${base}/brief`} className="text-sm font-medium text-accent hover:underline">
                {approved ? "Read it" : draft ? "Review the draft" : "Open"}
              </Link>
            </div>
            {approved ? (
              <div className="mt-3 space-y-2">
                <p className="font-serif text-lg leading-snug text-ink">{approved.body.what_it_is}</p>
                <p className="text-sm text-ink-secondary">
                  <span className="text-ink-muted">Tone: </span>
                  {approved.body.tone}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-[15px] text-ink-secondary">{draft ? "A draft is ready. Read it, change anything, and approve it." : "Not written yet."}</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function NextStep(props: { step: LaunchStep; brand: Brand; base: string; hasDraft: boolean; isReading: boolean; waiting: number; hasAccount: boolean }) {
  const { step } = props;
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-accent">Next step</p>
        <p className="mt-1 text-lg font-semibold text-ink">{step.title}</p>
        <p className="mt-0.5 text-[15px] text-ink-secondary">{STEP_PROMISE[step.id]}</p>
      </div>
      <div className="shrink-0">
        <NextAction {...props} />
      </div>
    </div>
  );
}

function NextAction({ step, brand, base, hasDraft, isReading, waiting, hasAccount }: { step: LaunchStep; brand: Brand; base: string; hasDraft: boolean; isReading: boolean; waiting: number; hasAccount: boolean }) {
  const link = (href: string, label: string) => (
    <Button asChild>
      <Link href={href}>
        {label}
        <ArrowRight />
      </Link>
    </Button>
  );

  switch (step.id) {
    case "brief":
      if (isReading) return <p className="text-sm text-ink-secondary">Reading {brand.source_kind === "github" ? "your repo" : "your site"} now…</p>;
      return hasDraft ? link(`${base}/brief`, "Review your brief") : <RunButton action={writeBriefAgain.bind(null, brand.id)}>Write my brief</RunButton>;
    case "calendar":
      return <RunButton action={planCalendar.bind(null, brand.id)}>Plan the next 30 days</RunButton>;
    case "videos":
      return brand.style_version_id ? <RunButton action={makeThisWeek.bind(null, brand.id)} then={`${base}/queue`}>Make this week’s videos</RunButton> : link(`${base}/settings#style`, "Pick your video style");
    case "posting":
      if (waiting) return link(`${base}/queue`, `Approve ${waiting} ${waiting === 1 ? "video" : "videos"}`);
      return link(`${base}/settings#instagram`, hasAccount ? "Turn on auto-post" : "Connect Instagram");
    case "report":
      return link(`${base}/reports`, "See reports");
    default:
      return null;
  }
}

function Stat({ label, value, hint, tone }: { label: string; value: number; hint: string; tone?: "accent" }) {
  return (
    <div className="rounded-2xl border border-border bg-canvas-card p-4 shadow-subtle sm:p-5">
      <dt className="text-[13px] text-ink-muted">{label}</dt>
      <dd className={`mt-1 font-serif text-4xl tabular-nums tracking-[-0.02em] ${tone === "accent" && value ? "text-accent" : "text-navy-950"}`}>{value}</dd>
      <dd className="text-[12px] text-ink-faint">{hint}</dd>
    </div>
  );
}

function DateBlock({ iso, timeZone }: { iso: string; timeZone: string }) {
  const d = new Date(iso);
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone }).format(d);
  const dayNum = new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone }).format(d);
  return (
    <span className="grid w-11 shrink-0 place-items-center rounded-lg bg-canvas-subtle py-1 ring-1 ring-inset ring-border-subtle">
      <span className="text-[10px] font-medium uppercase tracking-[0.06em] text-ink-muted">{weekday}</span>
      <span className="font-serif text-lg leading-none text-ink">{dayNum}</span>
    </span>
  );
}

