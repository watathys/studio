"use client";

import { useState } from "react";
import { CONTENT_KIND_LABELS } from "@lore/shared";
import type { QueueEntry, WritingItem } from "@/lib/brands/data";
import { cn } from "@/lib/utils";
import { ReviewCard, type ReviewChoices } from "./review-card";
import type { VoiceChoice } from "./video-look";
import { day } from "./format";

type Tab = { id: string; at: string; title: string } & ({ kind: "review"; entry: QueueEntry } | { kind: "writing"; item: WritingItem });

type Props = {
  entries: readonly QueueEntry[];
  /** Videos "Make this week" is still writing: tabs that load, and fill in as each one is done. */
  writing: readonly WritingItem[];
  avoid: string[];
  timeZone: string;
  choices: ReviewChoices;
  /** Per video: the voice it gets unless another is picked, by style id. */
  fallbackVoices: Readonly<Record<string, Readonly<Record<string, VoiceChoice>>>>;
};

/**
 * The week's videos to approve, one tab each, numbered in the order they post. Every video stays mounted while you
 * flip between tabs, so edits in one are still there when you come back to it.
 */
export function WeekReview({ entries, writing, avoid, timeZone, choices, fallbackVoices }: Props) {
  const tabs: Tab[] = [
    ...entries.map((entry): Tab => ({ id: entry.item.id, at: entry.item.scheduled_for, title: entry.item.title, kind: "review", entry })),
    ...writing.map((item): Tab => ({ id: item.id, at: item.scheduled_for, title: item.title, kind: "writing", item })),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  const [picked, setPicked] = useState<string | null>(null);
  // Approving or dropping takes a video out of the list: fall back to the first one still here.
  const current = tabs.find((t) => t.id === picked) ?? tabs.find((t) => t.kind === "review") ?? tabs[0];
  if (!current) return null;
  const reviewCount = tabs.filter((t) => t.kind === "review").length;

  const move = (e: React.KeyboardEvent, i: number) => {
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (next === null || !tabs[next]) return;
    e.preventDefault();
    setPicked(tabs[next].id);
    document.getElementById(`tab-${tabs[next].id}`)?.focus();
  };

  return (
    <section aria-labelledby="review-heading" className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="review-heading" className="text-[15px] font-semibold text-ink">
          To approve
        </h2>
        <div role="tablist" aria-labelledby="review-heading" className="flex flex-wrap gap-2">
          {tabs.map((t, i) => {
            const selected = t.id === current.id;
            return (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`panel-${t.id}`}
                aria-label={`Video ${i + 1}: ${t.title}${t.kind === "writing" ? " (still being written)" : ""}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setPicked(t.id)}
                onKeyDown={(e) => move(e, i)}
                className={cn(
                  "relative grid size-11 place-items-center rounded-xl border text-[15px] font-semibold transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                  selected ? "border-accent bg-accent text-white shadow-subtle" : "border-border bg-canvas-card text-ink hover:border-border-strong",
                )}
              >
                {t.kind === "writing" ? (
                  <span className={cn("size-4 rounded-full border-2 border-t-transparent motion-safe:animate-spin", selected ? "border-white" : "border-accent")} aria-hidden />
                ) : (
                  i + 1
                )}
              </button>
            );
          })}
        </div>
        <span className="text-[13px] text-ink-muted">
          {reviewCount} ready{writing.length ? `, ${writing.length} still being written` : ""}
        </span>
      </div>

      {tabs.map((t) => (
        <div key={t.kind === "review" ? `${t.id}-${t.entry.item.updated_at}` : t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={t.id !== current.id}>
          {t.kind === "review" ? <ReviewCard entry={t.entry} avoid={avoid} timeZone={timeZone} choices={choices} fallbackVoices={fallbackVoices[t.id] ?? {}} active={t.id === current.id} /> : <Writing item={t.item} timeZone={timeZone} />}
        </div>
      ))}
    </section>
  );
}

/** A video still being written: what it will be, and that it is on its way. */
function Writing({ item, timeZone }: { item: WritingItem; timeZone: string }) {
  return (
    <article aria-busy="true" className="grid gap-6 rounded-3xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-6 lg:grid-cols-[200px_1fr] lg:gap-8">
      <div className="mx-auto aspect-[9/16] w-full max-w-[200px] rounded-[22px] bg-[linear-gradient(180deg,rgb(14_22_38),rgb(6_10_20))] motion-safe:animate-pulse" aria-hidden />
      <div className="min-w-0 space-y-6">
        <header>
          <p className="text-[13px] text-ink-muted">
            {day(item.scheduled_for, timeZone)} · {CONTENT_KIND_LABELS[item.kind]}
          </p>
          <h3 className="mt-1 font-serif text-2xl leading-snug tracking-[-0.01em] text-navy-950">{item.title}</h3>
        </header>
        <p className="flex items-center gap-3 text-sm text-ink-secondary" role="status">
          <span className="size-4 shrink-0 rounded-full border-2 border-accent border-t-transparent motion-safe:animate-spin" aria-hidden />
          Writing the hooks and the script. This tab fills in by itself when it is done.
        </p>
        <div className="space-y-2" aria-hidden>
          {[92, 80, 86, 64].map((w) => (
            <div key={w} className="h-3 rounded-full bg-border motion-safe:animate-pulse" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
    </article>
  );
}
