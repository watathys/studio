import { CALENDAR_DAYS, type ContentKind } from "@lore/shared";
import { addDays, weekday, zonedInstant } from "./time";

/** Which days of the week (0 = Monday) a brand posts on, for each number of posts a week. Spread out, never back to back where avoidable. */
export const POST_DAYS: Record<number, readonly number[]> = {
  1: [2],
  2: [1, 4],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
  6: [0, 1, 2, 3, 4, 5],
  7: [0, 1, 2, 3, 4, 5, 6],
};

/** How much of the calendar each kind of video gets. */
export const KIND_SHARE: Readonly<Record<ContentKind, number>> = {
  history_story: 0.3,
  howto: 0.3,
  explainer: 0.2,
  build_in_public: 0.2,
};
const KIND_ORDER: readonly ContentKind[] = ["history_story", "howto", "explainer", "build_in_public"];

export type PlannedSlot = {
  slot: number;
  /** Local date in the brand's time zone, `2026-12-07`. */
  date: string;
  scheduled_for: Date;
  kind: ContentKind;
  pillar: number;
};

export type PlanInput = {
  /** First day the plan may use (the brand's local date), `2026-12-07`. */
  startDate: string;
  days?: number;
  postsPerWeek: number;
  /** `18:30` */
  postTime: string;
  timezone: string;
  /** Slot number of the first new slot (after any slots already on the calendar). */
  firstSlot?: number;
  /** Dates (local) that already have something on them. */
  skipDates?: ReadonlySet<string>;
  /** Kinds already planned (kept items), so the mix balances over the whole calendar and no kind repeats back to back. */
  existing?: readonly { kind: ContentKind; date: string }[];
};

/**
 * Lays out the calendar: which days, at what time, which kind of video, which pillar. No model is involved: the mix is
 * decided here so it is the same every time and can be checked. About 30% history stories, 30% how-tos, 20% explainers,
 * 20% build-in-public; never the same kind twice in a row; pillars take turns.
 */
export function planSlots(input: PlanInput): PlannedSlot[] {
  const days = input.days ?? CALENDAR_DAYS;
  const weekdays = POST_DAYS[input.postsPerWeek];
  if (!weekdays) throw new RangeError("posts per week must be 1 to 7");

  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(input.startDate, i);
    if (weekdays.includes(weekday(date)) && !input.skipDates?.has(date)) dates.push(date);
  }

  const counts: Record<ContentKind, number> = { history_story: 0, howto: 0, explainer: 0, build_in_public: 0 };
  const existing = [...(input.existing ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  for (const e of existing) counts[e.kind]++;
  let total = existing.length;
  // The kind just before the first new slot, so the first new one differs from it.
  const before = existing.filter((e) => e.date < (dates[0] ?? "")).at(-1)?.kind;
  let previous: ContentKind | undefined = before;
  const firstSlot = input.firstSlot ?? 0;

  return dates.map((date, i) => {
    total++;
    // Pick the kind furthest behind its share, skipping the one just used. Ties go in KIND_ORDER.
    let best: ContentKind | undefined;
    let bestGap = -Infinity;
    for (const kind of KIND_ORDER) {
      if (kind === previous) continue;
      const gap = KIND_SHARE[kind] * total - counts[kind];
      if (gap > bestGap + 1e-9) {
        best = kind;
        bestGap = gap;
      }
    }
    const kind = best!;
    counts[kind]++;
    previous = kind;
    return {
      slot: firstSlot + i,
      date,
      scheduled_for: zonedInstant(date, input.postTime, input.timezone),
      kind,
      pillar: (firstSlot + i) % 3,
    };
  });
}
