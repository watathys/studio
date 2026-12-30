"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { PLATFORM_LABELS, type Platform, type PostOptions, type Schedule } from "@lore/shared";
import { markAsPosted, postItNow, putOnDay, takeOffCalendar } from "@/app/app/(shell)/brands/[id]/calendar/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-helpers";
import type { CalendarVideo } from "@/lib/brands/calendar";
import type { AccountView } from "@/lib/social/accounts";
import { TiktokOptions } from "./tiktok-options";

type Props = {
  brandId: string;
  video: CalendarVideo;
  accounts: readonly AccountView[];
  today: string;
  timeZone: string;
  /** Picked here or by a click on the calendar. */
  date: string;
  onDate: (date: string) => void;
  initialTime: string;
  /** Called with what to tell the founder once it is saved. */
  onDone: (text: string) => void;
};

const longDay = (date: string) => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

/** The day, the time and the places one finished video goes to. */
export function ScheduleForm({ brandId, video, accounts, today, timeZone, date, onDate, initialTime, onDone }: Props) {
  const router = useRouter();
  const id = useId();
  const { item, posts } = video;
  const isScheduled = item.status === "scheduled";
  const isOut = (p: Platform) => posts.some((x) => x.platform === p && x.status === "posted");
  const open = accounts.filter((a) => a.state === "connected" && !isOut(a.platform)).map((a) => a.platform);

  const [time, setTime] = useState(initialTime);
  const [ticked, setTicked] = useState<readonly Platform[]>(isScheduled ? open.filter((p) => posts.some((x) => x.platform === p)) : open);
  const [tiktok, setTiktok] = useState<PostOptions>(posts.find((p) => p.platform === "tiktok")?.options ?? {});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const chosen: Schedule["posts"] = ticked.map((platform) => ({ platform, options: platform === "tiktok" ? tiktok : {} }));
  const tiktokMissing = ticked.includes("tiktok") && !tiktok.privacy;

  const run = (action: () => Promise<ActionResult>, done: string) =>
    start(async () => {
      setError(null);
      const result = await action().catch((): ActionResult => ({ ok: false, error: "We could not reach the server. Check your connection and try again." }));
      if (!result.ok) return setError(result.error);
      onDone(done);
      router.refresh();
    });

  const save = () => {
    if (!date) return setError("Pick a day first. Click one on the calendar, or use the date field.");
    if (tiktokMissing) return setError("Choose who can see the video on TikTok.");
    run(() => putOnDay(brandId, item.id, { date, time, posts: chosen }), `“${item.title}” is on ${longDay(date)}.`);
  };
  const now = () => {
    if (tiktokMissing) return setError("Choose who can see the video on TikTok.");
    const where = new Intl.ListFormat("en-GB").format(ticked.map((p) => PLATFORM_LABELS[p]));
    if (window.confirm(`Post “${item.title}” on ${where} now?`)) run(() => postItNow(brandId, item.id, chosen), "It goes out within five minutes.");
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-date`}>Day</Label>
          <Input id={`${id}-date`} type="date" min={today} value={date} onChange={(e) => onDate(e.target.value)} className="min-w-0 px-2.5" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-time`}>Time</Label>
          <Input id={`${id}-time`} type="time" required value={time} onChange={(e) => setTime(e.target.value)} className="min-w-0 px-2.5" aria-describedby={`${id}-zone`} />
        </div>
        <p id={`${id}-zone`} className="col-span-2 text-[13px] text-ink-secondary">
          {timeZone.replaceAll("_", " ")} time
        </p>
      </div>

      {open.length ? (
        <fieldset>
          <legend className="text-sm font-semibold text-ink">Post it on</legend>
          {open.map((p) => (
            <label key={p} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-ink">
              <input type="checkbox" checked={ticked.includes(p)} onChange={(e) => setTicked((all) => (e.target.checked ? [...all, p] : all.filter((x) => x !== p)))} className="size-5 accent-[var(--accent)]" />
              {PLATFORM_LABELS[p]}
            </label>
          ))}
        </fieldset>
      ) : null}
      {ticked.includes("tiktok") ? <TiktokOptions brandId={brandId} value={tiktok} onChange={setTiktok} /> : null}

      <p className="text-sm text-ink-secondary">
        {ticked.length ? "It posts by itself on that day." : open.length ? "Nothing is ticked, so this only marks the day. You post it yourself." : "No account is connected, so this only marks the day. Download the video and post it yourself."}
      </p>
      {error ? (
        <p role="alert" className="text-sm text-risk-caution">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : isScheduled ? "Save changes" : "Schedule"}
        </Button>
        {ticked.length ? (
          <Button type="button" variant="outline" disabled={pending} onClick={now}>
            Post now
          </Button>
        ) : null}
        {isScheduled && !posts.length ? (
          <Button type="button" variant="outline" disabled={pending} onClick={() => run(() => markAsPosted(brandId, item.id), "Marked as posted.")}>
            Mark as posted
          </Button>
        ) : null}
        {isScheduled && !posts.some((p) => p.status === "posted") ? (
          <Button type="button" variant="ghost" disabled={pending} onClick={() => run(() => takeOffCalendar(brandId, item.id), "Taken off the calendar.")}>
            Take off the calendar
          </Button>
        ) : null}
      </div>
    </form>
  );
}
