import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarRow } from "@/components/brands/calendar-row";
import { RunButton } from "@/components/brands/run-button";
import { day } from "@/components/brands/format";
import { loadBrandFor } from "@/lib/brands/context";
import { loadBriefs, loadItems } from "@/lib/brands/data";
import { createClient } from "@/lib/supabase/server";
import { makeThisWeek, planCalendar } from "./actions";

export const metadata = { title: "Calendar · Lore Studio" };

const DAY = 86_400_000;

export default async function CalendarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const brand = await loadBrandFor(supabase, id);
  if (!brand) notFound();
  const [briefs, items] = await Promise.all([loadBriefs(supabase, brand.id), loadItems(supabase, brand.id)]);
  const brief = briefs.find((b) => b.status === "approved");

  if (!brief) {
    return <p className="rounded-lg border-2 border-dashed border-input p-8 text-muted-foreground">Approve the Brand Brief first. The calendar is planned from it.</p>;
  }

  const now = Date.now();
  const upcoming = items.filter((i) => Date.parse(i.scheduled_for) >= now - DAY || i.status !== "idea");
  const dueThisWeek = items.filter((i) => i.status === "idea" && Date.parse(i.scheduled_for) < now + 7 * DAY).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <RunButton action={makeThisWeek.bind(null, brand.id)} variant="brand" disabled={dueThisWeek === 0 || !brand.style_version_id}>
          Make this week{dueThisWeek ? ` (${dueThisWeek})` : ""}
        </RunButton>
        <RunButton
          action={planCalendar.bind(null, brand.id)}
          variant="outline"
          confirm={items.length ? "Plan the next 30 days again? Ideas nobody has started on are replaced. Anything already being made or posted stays." : undefined}
        >
          {items.length ? "Plan the next 30 days again" : "Plan the next 30 days"}
        </RunButton>
      </div>
      {!brand.style_version_id ? (
        <p className="text-sm">
          Pick the style your videos are made in before making them.{" "}
          <Link href={`/app/brands/${brand.id}/settings`} className="font-semibold underline">
            Open settings
          </Link>
        </p>
      ) : null}

      {upcoming.length === 0 ? (
        <p className="rounded-lg border-2 border-dashed border-input p-8 text-muted-foreground">
          No calendar yet. Planning mixes story reels about the problem&rsquo;s history, how-tos, product explainers and build-in-public clips, {brand.posts_per_week} a week, each with a hook draft.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {upcoming.length} on the calendar until {day(upcoming[upcoming.length - 1]!.scheduled_for, brand.timezone)}. Times are in {brand.timezone}.
          </p>
          <ul className="space-y-3">
            {upcoming.map((item) => (
              <CalendarRow key={item.id} item={item} pillar={brief.body.pillars[item.pillar]?.name ?? ""} timeZone={brand.timezone} canMake />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
