"use client";

import { AlertTriangle, Download, X } from "lucide-react";
import { videoLabel, PLATFORM_LABELS } from "@lore/shared";
import { Button } from "@/components/ui/button";
import type { CalendarVideo } from "@/lib/brands/calendar";
import { when } from "../format";
import { isStuck, videoState } from "./video-state";

type Props = { video: CalendarVideo; timeZone: string; onClose: () => void; children: React.ReactNode };

const fileName = (title: string) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "video"}.mp4`;

/** The open video: watch it, download it, and (as children) decide when it goes out. */
export function VideoPanel({ video, timeZone, onClose, children }: Props) {
  const { item, posts, videoUrl } = video;
  const date = item.status === "posted" ? item.posted_at : item.scheduled_for;
  return (
    <section aria-labelledby="open-video" className="rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-ink-muted">{videoLabel(item)}</p>
          <h2 id="open-video" tabIndex={-1} className="mt-0.5 font-serif text-xl leading-snug text-navy-950 outline-none">
            {item.title}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {videoState(video)}
            {date ? <span className="tabular-nums"> · {when(date, timeZone)}</span> : null}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close this video" className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-canvas-subtle hover:text-ink">
          <X className="size-4" aria-hidden />
        </button>
      </div>

      {posts.filter((p) => p.note).map((p) => (
        <p key={p.platform} role={isStuck(p) ? "alert" : undefined} className="mt-4 flex gap-2 rounded-xl bg-risk-caution-bg px-3 py-2.5 text-sm text-ink">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-risk-caution" aria-hidden />
          <span>
            <span className="font-semibold">{PLATFORM_LABELS[p.platform]}:</span> {p.note}
          </span>
        </p>
      ))}

      {videoUrl ? (
        <div className="mt-4 flex gap-4">
          <video src={videoUrl} controls playsInline preload="metadata" aria-label={item.title} className="aspect-[9/16] w-36 shrink-0 rounded-xl bg-navy-950" />
          <div className="min-w-0 space-y-3">
            <Button asChild variant="outline" size="sm">
              <a href={`${videoUrl}&download=${encodeURIComponent(fileName(item.title))}`}>
                <Download aria-hidden />
                Download
              </a>
            </Button>
            {/* Only videos from before captions were dropped have one, and it still goes out with them. */}
            {item.caption ? <p className="line-clamp-[9] select-text whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink-secondary">{item.caption}</p> : null}
          </div>
        </div>
      ) : null}
      {children ? <div className="mt-5 border-t border-border-subtle pt-5">{children}</div> : null}
    </section>
  );
}
