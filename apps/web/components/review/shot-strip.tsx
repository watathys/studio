"use client";

import { Check, RefreshCw } from "lucide-react";
import { Fragment, memo, useEffect, useRef } from "react";
import { formatTime, shotAt, type ReviewTimeline } from "@lore/shared";
import { cn } from "@/lib/utils";

type Props = {
  timeline: ReviewTimeline;
  thumbs: Record<string, string>;
  /** Open notes per shot id. */
  counts: Record<string, number>;
  /** Shots that already have an open "remake" note. */
  remade: ReadonlySet<string>;
  frame: number;
  onSeek: (frame: number) => void;
  onRemake: (shotId: string) => void;
  disabled?: boolean;
};

/**
 * Every shot of this hook's video as a thumbnail, in order. Tap one to jump to it. "Remake this shot" adds a note
 * on the whole shot, and the badge counts the notes the shot has.
 */
function ShotStripView({ timeline, thumbs, counts, remade, frame, onSeek, onRemake, disabled }: Props) {
  const scroller = useRef<HTMLUListElement>(null);
  const current = shotAt(timeline, frame);

  // Keep the shot being played in view.
  useEffect(() => {
    const box = scroller.current;
    const item = current ? box?.querySelector<HTMLElement>(`[data-shot="${CSS.escape(current.id)}"]`) : null;
    if (!box || !item) return;
    box.scrollTo({ left: item.offsetLeft - box.clientWidth / 2 + item.clientWidth / 2, behavior: "smooth" });
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ul ref={scroller} aria-label="Shots" className="flex snap-x gap-2 overflow-x-auto pb-2 [scrollbar-width:thin]">
      {timeline.shots.map((s, i) => {
        const isCurrent = current?.id === s.id;
        const count = counts[s.id] ?? 0;
        const asked = remade.has(s.id);
        const startsBody = s.part === "body" && timeline.shots[i - 1]?.part !== "body";
        const u = isCurrent ? Math.max(0, Math.min(1, (frame - s.a) / Math.max(1, s.b - s.a))) : 0;
        return (
          <Fragment key={s.id}>
          {startsBody && <li aria-hidden className="mx-1 w-0 shrink-0 self-stretch border-l-2 border-dashed border-input" />}
          <li data-shot={s.id} className="w-20 shrink-0 snap-start">
            <button
              type="button"
              onClick={() => onSeek(s.a)}
              aria-label={`Go to shot ${s.id}, ${formatTime(s.a, timeline.fps)}${count ? `, ${count} note${count === 1 ? "" : "s"}` : ""}`}
              aria-current={isCurrent ? "true" : undefined}
              className={cn("relative block aspect-[9/16] w-full overflow-hidden rounded-md border-2 bg-muted", isCurrent ? "border-foreground" : "border-transparent hover:border-input")}
            >
              {thumbs[s.id] ? (
                // eslint-disable-next-line @next/next/no-img-element -- a small data: URI, nothing to optimise
                <img src={thumbs[s.id]} alt="" className="size-full object-cover" draggable={false} />
              ) : (
                <span className="grid size-full place-items-center text-xs text-muted-foreground">{s.id}</span>
              )}
              {count > 0 && (
                <span className="absolute right-1 top-1 grid min-w-5 place-items-center rounded-full bg-brand px-1 text-xs font-black text-brand-foreground" aria-hidden>
                  {count}
                </span>
              )}
              {isCurrent && <span className="absolute inset-x-0 bottom-0 h-1 bg-black/40" aria-hidden><span className="block h-full bg-brand" style={{ width: `${u * 100}%` }} /></span>}
            </button>
            <p className="mt-1 truncate text-center text-xs tabular-nums text-muted-foreground">
              {s.id} · {formatTime(s.a, timeline.fps)}
            </p>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRemake(s.id)}
              aria-pressed={asked}
              className={cn(
                "mt-1 flex min-h-9 w-full items-center justify-center gap-1 rounded-md border-2 px-1 text-center text-[11px] font-semibold leading-tight transition-colors disabled:opacity-50",
                asked ? "border-brand bg-brand/15" : "border-input hover:border-foreground",
              )}
            >
              {asked ? <Check className="size-3.5 shrink-0" /> : <RefreshCw className="size-3.5 shrink-0" />}
              {asked ? "Remake asked" : "Remake this shot"}
            </button>
          </li>
          </Fragment>
        );
      })}
    </ul>
  );
}

export const ShotStrip = memo(ShotStripView);
