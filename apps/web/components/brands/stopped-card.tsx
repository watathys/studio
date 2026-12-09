"use client";

import { useState } from "react";
import { CONTENT_KIND_LABELS } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setSkipped } from "@/app/app/(shell)/brands/[id]/calendar/actions";
import { rescheduleItem, resolveItem } from "@/app/app/(shell)/brands/[id]/queue/actions";
import type { QueueEntry } from "@/lib/brands/data";
import { RunButton } from "./run-button";
import { StatusChip } from "./status-chip";
import { day } from "./format";

/** A video that stopped and needs a person: what happened, the finished video if there is one, and what can be done. */
export function StoppedCard({ entry, timeZone, autoPost }: { entry: QueueEntry; timeZone: string; autoPost: boolean }) {
  const { item, videoUrl } = entry;
  const [date, setDate] = useState("");
  const [time, setTime] = useState("18:00");
  const [message, setMessage] = useState<string | null>(null);
  const hasVideo = Boolean(item.final_render_id);

  return (
    <article className="space-y-4 rounded-lg border border-risk-caution-border bg-canvas-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-ink-secondary">
            {day(item.scheduled_for, timeZone)} · {CONTENT_KIND_LABELS[item.kind]}
          </p>
          <h3 className="mt-1 font-serif text-2xl leading-snug tracking-[-0.01em] text-navy-950">{item.title}</h3>
        </div>
        <StatusChip status={item.status} />
      </header>

      {item.note ? <p className="text-sm">{item.note}</p> : null}
      {videoUrl ? <video src={videoUrl} controls playsInline preload="metadata" className="aspect-[9/16] max-h-[28rem] rounded-md bg-black" /> : null}

      <div className="flex flex-wrap gap-2">
        {item.status === "needs_attention" && hasVideo ? (
          <RunButton action={resolveItem.bind(null, item.brand_id, item.id, "approve_flagged")} variant="default">
            Approve for posting
          </RunButton>
        ) : null}
        {hasVideo ? (
          <RunButton action={resolveItem.bind(null, item.brand_id, item.id, "retry_post")} variant="outline">
            Try posting again
          </RunButton>
        ) : null}
        {hasVideo && autoPost ? (
          <RunButton action={resolveItem.bind(null, item.brand_id, item.id, "post_now")} variant="outline">
            Post now
          </RunButton>
        ) : null}
        {!item.publish_token ? (
          <RunButton action={resolveItem.bind(null, item.brand_id, item.id, "rerender")} variant="ghost" confirm="Render this video again?">
            Render it again
          </RunButton>
        ) : null}
        <RunButton action={setSkipped.bind(null, item.brand_id, item.id, true)} variant="ghost">
          Drop
        </RunButton>
      </div>
      {item.publish_token ? <p className="text-sm text-ink-secondary">This one may already be on Instagram, so it will not be rendered again. Check the account before posting again.</p> : null}

      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const r = await rescheduleItem(item.brand_id, item.id, date, time);
          setMessage(r.ok ? "Moved." : r.error);
        }}
      >
        <label className="text-sm font-semibold">
          Move to
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="mt-1 h-10 w-44" />
        </label>
        <Input aria-label="Time" type="time" value={time} onChange={(e) => setTime(e.target.value)} required className="h-10 w-32" />
        <Button type="submit" size="sm" variant="outline">
          Move
        </Button>
        {message ? <span className="text-sm text-ink-secondary">{message}</span> : null}
      </form>
    </article>
  );
}
