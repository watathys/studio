"use client";

import { useEffect, type ReactNode, type RefObject } from "react";
import { frameAtTime, frameOfMediaTime, normalizePoint, pinsNear, seekTime, type HookNote } from "@lore/shared";
import { cn } from "@/lib/utils";
import type { PinDraft } from "./types";

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  url: string;
  fps: number;
  /** Frame to show when the video has loaded (keeps your place when you switch hooks). */
  startFrame: number;
  notes: HookNote[];
  frame: number;
  draft: PinDraft | null;
  /** The number the next pin will get. */
  nextPin: number;
  activeNoteId: string | null;
  /** Where the user is: the exact frame when paused, about 8 times a second while playing. */
  onFrame: (frame: number, paused: boolean) => void;
  onDraft: (draft: PinDraft) => void;
  onSelectNote: (id: string) => void;
  /** The note box, drawn over the picture next to the draft pin. */
  children?: ReactNode;
  className?: string;
};

/** While playing, tell the page about every 4th frame (about 8 times a second) so it is not redrawn 30 times a second. */
const PLAYING_REPORT_EVERY = 4;

/**
 * The 9:16 video, with frame-accurate position and a click layer. The picture is the whole frame (the box is exactly
 * 9:16), so a click maps straight to a 0..1 position.
 */
export function FramePlayer({ videoRef, url, fps, startFrame, notes, frame, draft, nextPin, activeNoteId, onFrame, onDraft, onSelectNote, children, className }: Props) {
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let alive = true;
    let last = -1;
    const report = (f: number, force: boolean) => {
      if (!alive) return;
      if (force || v.paused || Math.abs(f - last) >= PLAYING_REPORT_EVERY || f < last) {
        last = f;
        onFrame(f, v.paused);
      }
    };
    const exact = () => report(frameAtTime(v.currentTime, fps), true);

    // requestVideoFrameCallback says exactly which frame was just shown. Without it, read the clock.
    let handle = 0;
    const hasCallback = typeof v.requestVideoFrameCallback === "function";
    const onVideoFrame: VideoFrameRequestCallback = (_now, meta) => {
      report(frameOfMediaTime(meta.mediaTime, fps), false);
      handle = v.requestVideoFrameCallback(onVideoFrame);
    };
    const onRaf = () => {
      report(frameAtTime(v.currentTime, fps), false);
      handle = requestAnimationFrame(onRaf);
    };
    handle = hasCallback ? v.requestVideoFrameCallback(onVideoFrame) : requestAnimationFrame(onRaf);

    const onLoaded = () => {
      if (startFrame > 0) v.currentTime = seekTime(startFrame, fps);
      else exact();
    };
    v.addEventListener("loadedmetadata", onLoaded);
    v.addEventListener("seeked", exact);
    v.addEventListener("pause", exact);
    v.addEventListener("play", exact);
    v.addEventListener("ended", exact);
    if (v.readyState >= 1) exact();

    return () => {
      alive = false;
      if (hasCallback) v.cancelVideoFrameCallback(handle);
      else cancelAnimationFrame(handle);
      v.removeEventListener("loadedmetadata", onLoaded);
      v.removeEventListener("seeked", exact);
      v.removeEventListener("pause", exact);
      v.removeEventListener("play", exact);
      v.removeEventListener("ended", exact);
    };
    // startFrame only matters when this video loads; the video is remounted per render (key), so it is stable here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoRef, url, fps, onFrame]);

  const onPicture = (e: React.MouseEvent<HTMLDivElement>) => {
    const v = videoRef.current;
    if (!v) return;
    if (!v.paused) {
      v.pause(); // a click while playing just pauses, on the exact frame
      return;
    }
    const { x, y } = normalizePoint(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
    onDraft({ x, y, frame: frameAtTime(v.currentTime, fps) });
  };

  const shown = pinsNear(notes, frame);

  return (
    <div className={cn("relative aspect-[9/16] w-full select-none overflow-hidden rounded-xl border-2 border-foreground bg-black", className)}>
      <video
        ref={videoRef}
        key={url}
        src={url}
        playsInline
        preload="auto"
        disablePictureInPicture
        className="absolute inset-0 size-full object-cover"
        aria-label="Video"
      />
      {/* The click layer: pause, or drop a pin on the frame. */}
      <div
        role="presentation"
        onClick={onPicture}
        className="absolute inset-0 cursor-crosshair touch-manipulation"
        data-testid="picture"
      >
        {shown.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectNote(n.id);
            }}
            style={{ left: `${n.x * 100}%`, top: `${n.y * 100}%` }}
            aria-label={`Note ${n.pin}: ${n.note}`}
            className={cn(
              "absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-brand text-sm font-black text-brand-foreground shadow-lg",
              n.status !== "open" && "bg-white/70 opacity-70",
              activeNoteId === n.id && "ring-4 ring-white/80",
            )}
          >
            {n.pin}
          </button>
        ))}
        {draft && (
          <span
            style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%` }}
            className="pointer-events-none absolute grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-dashed border-white bg-brand/80 text-sm font-black text-brand-foreground shadow-lg"
          >
            {nextPin}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}
