"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { monthDays, shiftMonth } from "@lore/shared";
import { Button } from "@/components/ui/button";
import type { CalendarVideo } from "@/lib/brands/calendar";
import { cn } from "@/lib/utils";
import { monthLabel } from "../format";
import { needsYou, videoState } from "./video-state";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const dayLabel = (date: string) => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

type Props = {
  /** `YYYY-MM`. */
  month: string;
  onMonth: (month: string) => void;
  today: string;
  /** The videos with a day, by that day. */
  byDay: ReadonlyMap<string, readonly CalendarVideo[]>;
  openId: string | null;
  onOpen: (id: string) => void;
  /** The day picked for the open video. */
  picked: string;
  /** Set while a video is open that can get a day: every day from today on is then a button. */
  onPick: ((date: string) => void) | null;
};

/** One month with the finished videos on their days. */
export function MonthGrid({ month, onMonth, today, byDay, openId, onOpen, picked, onPick }: Props) {
  return (
    <section aria-labelledby="month-heading">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="month-heading" aria-live="polite" className="font-serif text-2xl text-navy-950">
          {monthLabel(`${month}-01`)}
        </h2>
        <div className="flex gap-1">
          {month === today.slice(0, 7) ? null : (
            <Button type="button" variant="ghost" onClick={() => onMonth(today.slice(0, 7))}>
              Today
            </Button>
          )}
          <Button type="button" variant="ghost" size="icon" aria-label="Month before" onClick={() => onMonth(shiftMonth(month, -1))}>
            <ChevronLeft aria-hidden />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Next month" onClick={() => onMonth(shiftMonth(month, 1))}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-canvas-card shadow-subtle">
        <div aria-hidden className="grid grid-cols-7 border-b border-border-subtle text-center text-[13px] text-ink-muted">
          {WEEKDAYS.map((d) => (
            <span key={d} className="py-2">
              {d}
            </span>
          ))}
        </div>
        <ol className="grid grid-cols-7 gap-px bg-border-subtle">
          {monthDays(month).map((date) => {
            const videos = byDay.get(date) ?? [];
            const canPick = onPick !== null && date >= today;
            const isPicked = picked === date && onPick !== null;
            return (
              <li key={date} aria-label={dayLabel(date)} className={cn("relative min-h-16 bg-canvas-card p-1 sm:min-h-28 sm:p-1.5", !date.startsWith(month) && "bg-canvas-subtle", isPicked && "bg-accent-subtle ring-2 ring-inset ring-accent")}>
                {canPick ? (
                  <button type="button" onClick={() => onPick(date)} aria-label={`Pick ${dayLabel(date)}`} aria-pressed={isPicked} className="absolute inset-0 transition-colors duration-150 hover:bg-accent-subtle/70" />
                ) : null}
                <span
                  className={cn(
                    "pointer-events-none relative mx-auto grid size-7 place-items-center rounded-full text-[13px] tabular-nums sm:mx-0",
                    date === today ? "bg-navy-950 font-semibold text-canvas" : date < today || !date.startsWith(month) ? "text-ink-faint" : "text-ink-secondary",
                  )}
                >
                  {Number(date.slice(8))}
                </span>
                <ul className="pointer-events-none relative mt-1 space-y-1">
                  {videos.map((v) => (
                    <li key={v.item.id}>
                      <VideoChip video={v} isOpen={v.item.id === openId} onOpen={() => onOpen(v.item.id)} />
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function VideoChip({ video, isOpen, onOpen }: { video: CalendarVideo; isOpen: boolean; onOpen: () => void }) {
  const tone = needsYou(video) ? "bg-risk-caution-bg text-risk-caution" : video.item.status === "posted" ? "bg-navy-950 text-canvas" : "bg-risk-safe-bg text-risk-safe";
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${video.item.title}. ${videoState(video)}`}
      aria-pressed={isOpen}
      className={cn("pointer-events-auto block min-h-6 w-full rounded-md px-1 py-0.5 text-left text-[12px] leading-tight sm:px-1.5 sm:py-1", tone, isOpen && "ring-2 ring-accent")}
    >
      <span className="line-clamp-1 font-medium sm:line-clamp-2">{video.item.title}</span>
    </button>
  );
}
