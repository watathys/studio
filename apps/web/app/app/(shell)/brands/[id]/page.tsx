import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { videoLabel, isLaunched, launchSteps, PLATFORM_LABELS, STEP_PROMISE, type BrandItem, type Brand, type LaunchStep } from "@lore/shared";
import { PageHeader, Panel } from "@/components/app/page-header";
import { countOf, monthLabel, number, sourceLabel } from "@/components/brands/format";
import { LaunchTrack } from "@/components/brands/launch-track";
import { RunButton } from "@/components/brands/run-button";
import { StatusChip } from "@/components/brands/status-chip";
import { Button } from "@/components/ui/button";
import { brandPage } from "@/lib/brands/context";
import { loadBriefs, loadItems, loadJobs, loadReports } from "@/lib/brands/data";
import { loadAccounts } from "@/lib/social/accounts";
import { writeBriefAgain } from "./brief/actions";

export const metadata = { title: "Overview · Lore Studio" };

const COMING_UP = 6;

/** Where this business is: the launch track until its first video has a day, then what needs you and what goes out next. */
export default async function BrandOverview({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, brandId, brand: loading } = await brandPage(params);
  const [brand, briefs, items, reports, jobs, accounts] = await Promise.all([
    loading,
    loadBriefs(supabase, brandId),
    loadItems(supabase, brandId),
    loadReports(supabase, brandId),
    loadJobs(supabase, brandId),
    loadAccounts(supabase, brandId),
  ]);

  const approved = briefs.find((b) => b.status === "approved") ?? null;
  const draft = briefs[0]?.status === "draft" ? briefs[0] : null;
  const steps = launchSteps({ hasApprovedBrief: Boolean(approved), items, reportCount: reports.length });
  const launched = isLaunched(steps);
  const current = steps.find((s) => s.state === "current") ?? null;

  const count = (...statuses: BrandItem["status"][]) => items.filter((i) => statuses.includes(i.status)).length;
  const scripts = count("in_review");
  const toReview = count("draft_ready");
  const upcoming = items
    .flatMap((i) => (i.status === "scheduled" && i.scheduled_for ? [{ item: i, at: i.scheduled_for }] : []))
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(0, COMING_UP);
  const latest = reports[0] ?? null;
  const base = `/app/brands/${brand.id}`;
  const connected = accounts.flatMap((a) => (a.state === "connected" ? [PLATFORM_LABELS[a.platform]] : []));

  return (
    <div className="max-w-5xl space-y-8">
      <PageHeader
        title={brand.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-[13px] text-ink-muted">{sourceLabel(brand)}</span>
            <span className="text-[13px] text-ink-secondary">{connected.length ? `Posts to ${new Intl.ListFormat("en-GB").format(connected)}` : "No social accounts connected yet"}</span>
          </span>
        }
        actions={
          toReview ? (
            <Button asChild>
              <Link href={`${base}/review`}>
                Review {countOf(toReview, "video")}
                <ArrowRight />
              </Link>
            </Button>
          ) : null
        }
      />

      {!launched && current ? (
        <LaunchTrack steps={steps} next={<NextStep step={current} brand={brand} base={base} hasDraft={Boolean(draft)} isReading={jobs.active.some((j) => j.kind === "brief")} hasIdeas={count("idea") > 0} isWriting={jobs.active.some((j) => j.kind === "calendar")} scripts={scripts} toReview={toReview} />} />
      ) : null}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat href={`${base}/ideas`} label="Video ideas" value={count("idea")} hint="to approve or reject" />
        <Stat href={`${base}/generate`} label="Scripts" value={scripts} hint="ready to read" />
        <Stat href={`${base}/review`} label="To review" value={toReview} hint={`${count("approved", "rendering")} being made`} />
        <Stat href={`${base}/calendar`} label="Finished" value={count("finished")} hint="waiting for a day" />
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
              {upcoming.map(({ item, at }) => (
                <li key={item.id}>
                  <Link href={`${base}/calendar?video=${item.id}`} className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 transition-colors hover:bg-canvas-subtle">
                    <DateBlock iso={at} timeZone={brand.timezone} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium text-ink">{item.title}</p>
                      <p className="truncate text-[13px] text-ink-muted">{videoLabel(item)}</p>
                    </div>
                    <StatusChip status={item.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-[15px] text-ink-secondary">
              Finished videos show up here once you pick their day.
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

          <Panel>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-[15px] font-semibold text-ink">Brand assets</h2>
              <Link href={`${base}/assets`} className="text-sm font-medium text-accent hover:underline">
                Open
              </Link>
            </div>
            <p className="mt-3 text-[15px] text-ink-secondary">The characters, settings and website clips from your earlier videos, kept to use again.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

type NextProps = {
  step: LaunchStep;
  brand: Brand;
  base: string;
  hasDraft: boolean;
  isReading: boolean;
  hasIdeas: boolean;
  isWriting: boolean;
  scripts: number;
  toReview: number;
};

function NextStep(props: NextProps) {
  const { step } = props;
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-lg font-semibold text-ink">{step.title}</p>
        <p className="mt-0.5 text-[15px] text-ink-secondary">{STEP_PROMISE[step.id]}</p>
      </div>
      <div className="shrink-0">
        <NextAction {...props} />
      </div>
    </div>
  );
}

function NextAction({ step, brand, base, hasDraft, isReading, hasIdeas, isWriting, scripts, toReview }: NextProps) {
  const link = (href: string, label: string) => (
    <Button asChild>
      <Link href={`${base}${href}`}>
        {label}
        <ArrowRight />
      </Link>
    </Button>
  );

  switch (step.id) {
    case "brief":
      if (isReading) return <p className="text-sm text-ink-secondary">Reading {brand.source_kind === "github" ? "your repo" : "your site"} now…</p>;
      return hasDraft ? link("/brief", "Review your brief") : <RunButton action={writeBriefAgain.bind(null, brand.id)}>Write my brief</RunButton>;
    case "ideas":
      return link("/ideas", hasIdeas || isWriting ? "Open Video ideas" : "Get your first ideas");
    case "videos":
      if (toReview) return link("/review", `Review ${countOf(toReview, "video")}`);
      return link("/generate", scripts ? `Read ${countOf(scripts, "script")}` : "Open Video generation");
    case "calendar":
      return link("/calendar", "Open the calendar");
    case "report":
      return link("/reports", "See reports");
    default:
      return null;
  }
}

function Stat({ href, label, value, hint }: { href: string; label: string; value: number; hint: string }) {
  return (
    <div className="relative rounded-2xl border border-border bg-canvas-card p-4 shadow-subtle transition-colors duration-150 hover:border-border-strong sm:p-5">
      <dt className="text-[13px] text-ink-secondary">
        <Link href={href} className="after:absolute after:inset-0 after:rounded-2xl">
          {label}
        </Link>
      </dt>
      <dd className={`mt-1 font-serif text-4xl tabular-nums tracking-[-0.02em] ${value ? "text-navy-950" : "text-ink-faint"}`}>{value}</dd>
      <dd className="text-[13px] text-ink-muted">{hint}</dd>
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

