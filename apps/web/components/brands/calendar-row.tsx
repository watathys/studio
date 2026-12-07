"use client";

import { useState } from "react";
import { CONTENT_KIND_LABELS, type BrandItem } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { makeOne, saveFounderNote, setSkipped } from "@/app/app/(shell)/brands/[id]/calendar/actions";
import { RunButton } from "./run-button";
import { StatusChip } from "./status-chip";
import { day } from "./format";

type Props = { item: BrandItem; pillar: string; timeZone: string; canMake: boolean };

/** One idea on the calendar. */
export function CalendarRow({ item, pillar, timeZone, canMake }: Props) {
  const [note, setNote] = useState(item.founder_note);
  const [message, setMessage] = useState<string | null>(null);
  const hook = (item.hook_draft ?? {}) as { spoken?: string };
  const open = item.status === "idea";
  const needsNote = item.kind === "build_in_public" && (item.status === "idea" || item.status === "in_review");

  return (
    <li className="rounded-lg border-2 border-input bg-card p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-bold">{day(item.scheduled_for, timeZone)}</span>
        <span className="text-muted-foreground">{CONTENT_KIND_LABELS[item.kind]}</span>
        <span className="text-muted-foreground">· {pillar}</span>
        <span className="ml-auto">
          <StatusChip status={item.status} />
        </span>
      </div>
      <h3 className="mt-2 text-lg font-black leading-snug">{item.title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{item.idea}</p>
      {hook.spoken ? (
        <p className="mt-2 text-sm">
          <span className="font-semibold">Hook draft:</span> “{hook.spoken}”
        </p>
      ) : null}
      {item.note ? <p className="mt-2 text-sm text-destructive">{item.note}</p> : null}

      {needsNote ? (
        <div className="mt-3 space-y-2">
          <label htmlFor={`note-${item.id}`} className="text-sm font-semibold">
            What really happened? <span className="font-normal text-muted-foreground">The clip is written from this and nothing else.</span>
          </label>
          <Textarea id={`note-${item.id}`} value={note} rows={3} maxLength={2000} onChange={(e) => (setMessage(null), setNote(e.target.value))} placeholder="This week I shipped… It broke when… A customer told me…" />
          <div className="flex items-center gap-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={note.trim() === item.founder_note}
              onClick={async () => {
                const r = await saveFounderNote(item.brand_id, item.id, note);
                setMessage(r.ok ? "Saved." : r.error);
              }}
            >
              Save note
            </Button>
            {message ? <span className="text-sm text-muted-foreground">{message}</span> : null}
          </div>
        </div>
      ) : null}

      {open || item.status === "skipped" ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {open && canMake ? (
            <RunButton action={makeOne.bind(null, item.brand_id, item.id)} size="sm" variant="outline" disabled={needsNote && !item.founder_note.trim()}>
              Make this one now
            </RunButton>
          ) : null}
          <RunButton action={setSkipped.bind(null, item.brand_id, item.id, item.status !== "skipped")} size="sm" variant="ghost">
            {item.status === "skipped" ? "Put back" : "Drop"}
          </RunButton>
        </div>
      ) : null}
    </li>
  );
}
