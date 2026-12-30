"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { dayAndTime } from "@lore/shared";
import { Button } from "@/components/ui/button";
import type { CalendarVideo } from "@/lib/brands/calendar";
import type { AccountView } from "@/lib/social/accounts";
import { cn } from "@/lib/utils";
import { NoticeBar, type Notice } from "../notice-bar";
import { MonthGrid } from "./month-grid";
import { ScheduleForm } from "./schedule-form";
import { VideoPanel } from "./video-panel";
import { isGoingOut } from "./video-state";

type Props = {
  brandId: string;
  videos: readonly CalendarVideo[];
  accounts: readonly AccountView[];
  timeZone: string;
  /** The brand's usual posting time. */
  postTime: string;
  /** Today where the brand is. */
  today: string;
  initialId: string | null;
};

const dateOf = ({ item }: CalendarVideo): string | null => (item.status === "posted" ? item.posted_at : item.scheduled_for);

/** Finished videos next to the month: open one, click its day, schedule it. */
export function CalendarBoard({ brandId, videos, accounts, timeZone, postTime, today, initialId }: Props) {
  const dayOf = (v: CalendarVideo) => {
    const iso = dateOf(v);
    return iso ? dayAndTime(iso, timeZone).date : "";
  };
  const first = videos.find((v) => v.item.id === initialId);
  const [openId, setOpenId] = useState<string | null>(initialId);
  const [date, setDate] = useState(first ? dayOf(first) : "");
  const [month, setMonth] = useState((first && dayOf(first) ? dayOf(first) : today).slice(0, 7));
  const [notice, setNotice] = useState<Notice | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  const waiting = videos.filter((v) => v.item.status === "finished");
  const open = videos.find((v) => v.item.id === openId) ?? null;
  const canSchedule = open !== null && open.item.status !== "posted" && !isGoingOut(open);
  const byDay = useMemo(() => {
    const onDay = videos.flatMap((v) => {
      const iso = v.item.status === "posted" ? v.item.posted_at : v.item.scheduled_for;
      return iso ? [{ day: dayAndTime(iso, timeZone).date, iso, video: v }] : [];
    });
    return [...onDay].sort((a, b) => a.iso.localeCompare(b.iso)).reduce((map, { day, video }) => new Map(map).set(day, [...(map.get(day) ?? []), video]), new Map<string, CalendarVideo[]>());
  }, [videos, timeZone]);

  // On a phone the open video is above the month: bring it into view, and tell a screen reader about it.
  useEffect(() => {
    if (!openId) return;
    panel.current?.scrollIntoView({ block: "nearest" });
    panel.current?.querySelector<HTMLElement>("#open-video")?.focus({ preventScroll: true });
  }, [openId]);

  const show = (id: string) => {
    const video = videos.find((v) => v.item.id === id);
    setOpenId(id);
    setDate(video ? dayOf(video) : "");
    setNotice(null);
  };
  const close = () => {
    setOpenId(null);
    setDate("");
  };

  return (
    <>
      <div className="grid gap-8 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="space-y-6">
          <div ref={panel} className="scroll-mt-20 empty:hidden">
            {open ? (
              <VideoPanel video={open} timeZone={timeZone} onClose={close}>
                {canSchedule ? (
                  <ScheduleForm
                    key={`${open.item.id}-${open.item.updated_at}`}
                    brandId={brandId}
                    video={open}
                    accounts={accounts}
                    today={today}
                    timeZone={timeZone}
                    date={date}
                    onDate={setDate}
                    initialTime={open.item.scheduled_for ? dayAndTime(open.item.scheduled_for, timeZone).time : postTime}
                    onDone={(text) => {
                      setNotice({ id: `${open.item.id}-${text}`, text });
                      close();
                    }}
                  />
                ) : null}
              </VideoPanel>
            ) : null}
          </div>
          <Waiting brandId={brandId} videos={waiting} openId={openId} onOpen={show} />
        </div>
        <MonthGrid month={month} onMonth={setMonth} today={today} byDay={byDay} openId={openId} onOpen={show} picked={date} onPick={canSchedule ? setDate : null} />
      </div>
      <NoticeBar notice={notice} onClose={() => setNotice(null)} />
    </>
  );
}

type WaitingProps = { brandId: string; videos: readonly CalendarVideo[]; openId: string | null; onOpen: (id: string) => void };

function Waiting({ brandId, videos, openId, onOpen }: WaitingProps) {
  return (
    <section aria-labelledby="waiting-heading">
      <h2 id="waiting-heading" className="text-[15px] font-semibold text-ink">
        Finished, without a day <span className="font-normal tabular-nums text-ink-muted">{videos.length}</span>
      </h2>
      {videos.length ? (
        <ul className="mt-3 space-y-2">
          {videos.map(({ item }) => (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={item.id === openId}
                onClick={() => onOpen(item.id)}
                className={cn(
                  "flex min-h-14 w-full items-center justify-between gap-3 rounded-xl bg-canvas-card px-4 py-3 text-left ring-1 transition-colors duration-150",
                  item.id === openId ? "ring-2 ring-accent" : "ring-border hover:ring-border-strong",
                )}
              >
                <span className="line-clamp-2 text-sm font-medium leading-snug text-ink">{item.title}</span>
                <span className="shrink-0 text-sm font-semibold text-accent">Pick a day</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-ink-secondary">
          <p>A video shows up here once you make its final in Review.</p>
          <Button asChild variant="outline" size="sm">
            <Link href={`/app/brands/${brandId}/review`}>Open Review</Link>
          </Button>
        </div>
      )}
    </section>
  );
}
