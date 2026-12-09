import type { BrandItem, ContentKind } from "@lore/shared";
import { cn } from "@/lib/utils";
import { STATUS_LABEL, STATUS_TONE } from "./status-chip";

const KIND_SHORT: Record<ContentKind, string> = {
  history_story: "Story",
  howto: "How-to",
  explainer: "Explainer",
  build_in_public: "Build",
};

/** Solid colours for small marks (dots, legend), where the chip tints are too pale to see. */
const STATUS_DOT: Record<BrandItem["status"], string> = {
  idea: "bg-ink-faint",
  skipped: "bg-border-strong",
  in_review: "bg-accent",
  approved: "bg-risk-safe",
  rendering: "bg-risk-review",
  needs_attention: "bg-risk-caution",
  scheduled: "bg-risk-safe",
  posting: "bg-risk-safe",
  posted: "bg-navy-950",
  failed: "bg-risk-caution",
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKS = 5;
const DAY = 86_400_000;

/** `YYYY-MM-DD` for an instant, in the brand's time zone. */
function dateKey(iso: string | number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone }).format(new Date(iso));
}

/** The calendar days to draw: five weeks from the Monday of this week, as plain dates (no time zone maths needed). */
function gridDays(todayKey: string): string[] {
  const today = new Date(`${todayKey}T12:00:00Z`);
  const mondayOffset = (today.getUTCDay() + 6) % 7;
  const start = today.getTime() - mondayOffset * DAY;
  return Array.from({ length: WEEKS * 7 }, (_, i) => new Date(start + i * DAY).toISOString().slice(0, 10));
}

type Props = { items: BrandItem[]; timeZone: string; now: number };

/**
 * The next five weeks at a glance. Each video is a chip coloured by where it is (idea, waiting for you, scheduled,
 * posted) and links to its row below, where it can be changed.
 */
export function MonthGrid({ items, timeZone, now }: Props) {
  const todayKey = dateKey(now, timeZone);
  const days = gridDays(todayKey);
  const byDay = new Map<string, BrandItem[]>();
  for (const item of items) {
    if (item.status === "skipped") continue;
    const key = dateKey(item.scheduled_for, timeZone);
    byDay.set(key, [...(byDay.get(key) ?? []), item]);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-canvas-card shadow-subtle">
      <div className="grid grid-cols-7 border-b border-border-subtle bg-canvas-subtle/60">
        {WEEKDAYS.map((d) => (
          <div key={d} className="px-2 py-2 text-center text-[11px] font-medium uppercase tracking-[0.06em] text-ink-muted sm:text-left sm:px-3">
            {d}
          </div>
        ))}
      </div>
      <ol className="grid grid-cols-7">
        {days.map((key, i) => {
          const dayItems = byDay.get(key) ?? [];
          const past = key < todayKey;
          const isToday = key === todayKey;
          const dayNum = Number(key.slice(8));
          const showMonth = i === 0 || dayNum === 1;
          const label = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));
          return (
            <li
              key={key}
              aria-label={`${label}${dayItems.length ? `, ${dayItems.length} ${dayItems.length === 1 ? "video" : "videos"}` : ""}`}
              className={cn(
                "min-h-16 border-b border-r border-border-subtle p-1.5 sm:min-h-28 sm:p-2 [&:nth-child(7n)]:border-r-0",
                past && "bg-canvas-subtle/40",
                i >= (WEEKS - 1) * 7 && "border-b-0",
              )}
            >
              <div className="flex items-center justify-center sm:justify-start">
                <span
                  className={cn(
                    "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[12px] tabular-nums",
                    isToday ? "bg-accent font-semibold text-white" : past ? "text-ink-faint" : "text-ink-secondary",
                  )}
                >
                  {dayNum}
                  {showMonth && !isToday ? (
                    <span className="ml-1 hidden sm:inline">{new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`))}</span>
                  ) : null}
                </span>
              </div>
              {dayItems.length ? (
                <>
                  {/* Phone: one dot per video */}
                  <div className="mt-1 flex flex-wrap justify-center gap-1 sm:hidden" aria-hidden>
                    {dayItems.map((item) => (
                      <span key={item.id} className={cn("size-2 rounded-full", STATUS_DOT[item.status])} />
                    ))}
                  </div>
                  {/* Wider: a chip per video */}
                  <ul className="mt-1.5 hidden space-y-1 sm:block">
                    {dayItems.map((item) => (
                      <li key={item.id}>
                        <a
                          href={`#item-${item.id}`}
                          title={`${item.title} · ${STATUS_LABEL[item.status]}`}
                          className={cn(
                            "block rounded-md px-1.5 py-1 text-[11px] leading-tight ring-1 ring-inset transition-transform duration-150 hover:-translate-y-px",
                            STATUS_TONE[item.status],
                          )}
                        >
                          <span className="block font-semibold">{KIND_SHORT[item.kind]}</span>
                          <span className="line-clamp-2 opacity-90">{item.title}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** What the chip colours mean, so colour never carries meaning alone. */
export function GridLegend() {
  const shown: BrandItem["status"][] = ["idea", "in_review", "scheduled", "posted", "needs_attention"];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-[12px] text-ink-secondary">
      {shown.map((s) => (
        <li key={s} className="inline-flex items-center gap-1.5">
          <span className={cn("size-2.5 rounded-full", STATUS_DOT[s])} aria-hidden />
          {STATUS_LABEL[s]}
        </li>
      ))}
    </ul>
  );
}
