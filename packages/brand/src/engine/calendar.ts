import { CALENDAR_DAYS, type Brand, type BrandItem } from "@lore/shared";
import type { BrandAi } from "./ai";
import { BrandError } from "./week";
import { planSlots } from "../calendar/plan-slots";
import { addDays, localDate } from "../calendar/time";
import type { CalendarStore } from "./store";

/** Ideas the model writes in one call. Keeps each answer short enough to be reliable. */
const BATCH = 12;

export type CalendarDeps = { store: CalendarStore; ai: BrandAi; now?: () => Date };

const lengthFor = (kind: string) => (kind === "history_story" ? 45 : 40);

const isOpenIdea = (i: BrandItem) => i.status === "idea" && i.project_id === null;

/**
 * Makes the next 30 days: the planner picks days, times, kinds and pillars; the model writes an idea and a hook draft
 * for each. Items already being made or posted stay where they are; open ideas are replaced, but only once the new
 * ones are saved, so a failure never leaves an empty calendar.
 */
export async function generateCalendar(deps: CalendarDeps, input: { brandId: string }): Promise<{ created: number; replaced: number }> {
  const { store, ai } = deps;
  const now = (deps.now ?? (() => new Date()))();
  const brand: Brand = await store.loadBrand(input.brandId);
  const brief = await store.loadApprovedBrief(brand.id);
  if (!brief) throw new BrandError("Approve the Brand Brief first. The calendar is written from it.");

  const startDate = addDays(localDate(now, brand.timezone), 1);
  const upcoming = await store.listItemsFrom(brand.id, now);
  const open = upcoming.filter(isOpenIdea);
  const kept = upcoming.filter((i) => !isOpenIdea(i) && i.status !== "skipped");

  const slots = planSlots({
    startDate,
    days: CALENDAR_DAYS,
    postsPerWeek: brand.posts_per_week,
    postTime: brand.post_time,
    timezone: brand.timezone,
    firstSlot: await store.nextSlotNumber(brand.id),
    skipDates: new Set(kept.map((i) => localDate(new Date(i.scheduled_for), brand.timezone))),
    existing: kept.map((i) => ({ kind: i.kind, date: localDate(new Date(i.scheduled_for), brand.timezone) })),
  });
  if (slots.length === 0) return { created: 0, replaced: 0 };

  const fromReport = await store.latestNextIdeas(brand.id);
  const titles = kept.map((i) => i.title);
  const ideas = [];
  for (let at = 0; at < slots.length; at += BATCH) {
    const batch = slots.slice(at, at + BATCH);
    const filled = await ai.calendar({
      brief: brief.body,
      slots: batch.map((s) => ({ slot: s.slot, kind: s.kind, pillar: s.pillar, date: s.date })),
      fromReport,
      existingTitles: titles,
    });
    for (const f of filled) titles.push(f.title);
    ideas.push(...filled);
  }

  const bySlot = new Map(ideas.map((i) => [i.slot, i]));
  const created = await store.insertIdeas(
    brand.id,
    brief.id,
    slots.map((s) => ({ slot: s.slot, scheduled_for: s.scheduled_for, kind: s.kind, pillar: s.pillar, idea: bySlot.get(s.slot)!, length_s: lengthFor(s.kind) })),
  );
  const replaced = await store.deleteIdeas(open.map((i) => i.id));
  return { created, replaced };
}
