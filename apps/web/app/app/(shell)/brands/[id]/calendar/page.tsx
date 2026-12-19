import Link from "next/link";
import { notFound } from "next/navigation";
import type { BrandItem } from "@lore/shared";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { CalendarRow } from "@/components/brands/calendar-row";
import { GridLegend, MonthGrid } from "@/components/brands/month-grid";
import { RunButton } from "@/components/brands/run-button";
import { Button } from "@/components/ui/button";
import { loadBrandFor } from "@/lib/brands/context";
import { loadBriefs, loadItems } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";
import { makeThisWeek, planCalendar } from "./actions";

export const metadata = { title: "Calendar · Lore Studio" };

const DAY = 86_400_000;
const WEEK = 7 * DAY;
const NEEDS_YOU: ReadonlySet<BrandItem["status"]> = new Set(["in_review", "needs_attention", "failed"]);

/** The Monday (as a UTC date) of the calendar week an instant falls in, in the brand's time zone. Same weeks as the grid. */
function mondayOf(ms: number, timeZone: string): number {
  const key = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone }).format(new Date(ms));
  const noon = Date.parse(`${key}T12:00:00Z`);
  return noon - ((new Date(noon).getUTCDay() + 6) % 7) * DAY;
}

/** "This week", "Next week", then "Week of 21 Dec" (its Monday). Older items still stuck come first, as "Earlier". */
function weekLabel(iso: string, now: number, timeZone: string): string {
  const weeks = Math.round((mondayOf(Date.parse(iso), timeZone) - mondayOf(now, timeZone)) / WEEK);
  if (weeks < 0) return "Earlier, still needs you";
  if (weeks === 0) return "This week";
  if (weeks === 1) return "Next week";
  return `Week of ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(mondayOf(Date.parse(iso), timeZone)))}`;
}

export default async function CalendarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const brand = await loadBrandFor(supabase, id);
  if (!brand) notFound();
  const [briefs, items] = await Promise.all([loadBriefs(supabase, brand.id), loadItems(supabase, brand.id)]);
  const brief = briefs.find((b) => b.status === "approved");
  const base = `/app/brands/${brand.id}`;

  if (!brief) {
    return (
      <>
        <PageHeader title="Calendar" description="Thirty days of video ideas, planned from your Brand Brief." />
        <EmptyState
          title="Your calendar starts with the brief"
          action={
            <Button asChild>
              <Link href={`${base}/brief`}>Review your brief</Link>
            </Button>
          }
        >
          Approve the Brand Brief first. Every idea on the calendar comes from its topics and tone.
        </EmptyState>
      </>
    );
  }

  const now = Date.now();
  // From today on, plus anything older that is still stuck. What already posted is in Reports.
  const upcoming = items.filter((i) => Date.parse(i.scheduled_for) >= now - DAY || NEEDS_YOU.has(i.status));
  const dueThisWeek = items.filter((i) => i.status === "idea" && Date.parse(i.scheduled_for) < now + WEEK).length;
  const groups = upcoming.reduce<{ label: string; items: typeof upcoming }[]>((acc, item) => {
    const label = weekLabel(item.scheduled_for, now, brand.timezone);
    const last = acc[acc.length - 1];
    return last?.label === label ? [...acc.slice(0, -1), { label, items: [...last.items, item] }] : [...acc, { label, items: [item] }];
  }, []);

  return (
    <>
      <PageHeader
        title="Calendar"
        description={`${brand.posts_per_week} videos a week, mixing stories and tips that end on your product, how-to-use videos and build-in-public clips. Times are in ${brand.timezone}.`}
        actions={
          <>
            <RunButton
              action={planCalendar.bind(null, brand.id)}
              variant="outline"
              confirm={items.length ? "Plan the next 30 days again? Ideas nobody has started on are replaced. Anything already being made or posted stays." : undefined}
            >
              {items.length ? "Plan again" : "Plan the next 30 days"}
            </RunButton>
            {items.length ? (
              <RunButton action={makeThisWeek.bind(null, brand.id)} then={`${base}/queue`} disabled={dueThisWeek === 0 || !brand.style_version_id}>
                {dueThisWeek ? `Make this week’s ${dueThisWeek}` : "This week is made"}
              </RunButton>
            ) : null}
          </>
        }
      />

      {!brand.style_version_id ? (
        <p className="mb-6 rounded-2xl border border-risk-review-border bg-risk-review-bg px-4 py-3 text-sm text-ink">
          Pick the style your videos are made in before making them.{" "}
          <Link href={`${base}/settings#style`} className="font-semibold text-accent hover:underline">
            Pick a style
          </Link>
        </p>
      ) : null}

      {upcoming.length === 0 ? (
        <EmptyState title="No calendar yet" action={<RunButton action={planCalendar.bind(null, brand.id)}>Plan the next 30 days</RunButton>}>
          Lore plans {brand.posts_per_week} videos a week from your brief, each with a hook draft. You can drop or change any of them.
        </EmptyState>
      ) : (
        <div className="space-y-10">
          <section aria-label="Month view" className="space-y-3">
            <MonthGrid items={items} timeZone={brand.timezone} now={now} />
            <GridLegend />
          </section>

          {groups.map((g) => (
            <section key={g.label} aria-labelledby={`week-${g.label}`} className="space-y-3">
              <h2 id={`week-${g.label}`} className="flex items-baseline gap-3 text-[15px] font-semibold text-ink">
                {g.label}
                <span className="text-[13px] font-normal text-ink-muted">
                  {g.items.length} {g.items.length === 1 ? "video" : "videos"}
                </span>
              </h2>
              <ul className="space-y-3">
                {g.items.map((item) => (
                  <CalendarRow key={item.id} item={item} pillar={brief.body.pillars[item.pillar]?.name ?? ""} timeZone={brand.timezone} canMake />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
