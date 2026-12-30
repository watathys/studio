"use client";

import { useRef, useState, type RefObject } from "react";
import { circleAround, frameAtTime, isWholeFrame, normalizePoint, pinsNear, type Circle, type HookNote } from "@lore/shared";
import { PhoneCovers } from "@/components/review/phone-view";
import { useVideoFrame } from "@/components/review/use-video-frame";
import { cn } from "@/lib/utils";

type Point = { x: number; y: number };

/** A circle on one frame, before its note is written. */
export type CircleDraft = Circle & { frame: number };

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  url: string;
  title: string;
  fps: number;
  frame: number;
  notes: HookNote[];
  draft: CircleDraft | null;
  /** The number the next note gets. */
  nextPin: number;
  /** False when no round of changes is left: the video can only be watched. */
  canDraw: boolean;
  /** Shade the parts of the picture that a phone covers. */
  phoneView: boolean;
  onFrame: (frame: number, paused: boolean) => void;
  onDraft: (draft: CircleDraft) => void;
};

/**
 * The 9:16 video with a layer to draw on. A click plays or pauses. Drawing pauses the video on that exact frame and
 * leaves a circle around what was drawn.
 */
export function CirclePlayer({ videoRef, url, title, fps, frame, notes, draft, nextPin, canDraw, phoneView, onFrame, onDraft }: Props) {
  // The line being drawn. The ref is what the events read (a quick tap ends before React has drawn again); the state shows it.
  const gesture = useRef<{ points: readonly Point[]; wasPlaying: boolean } | null>(null);
  const [stroke, setStroke] = useState<readonly Point[]>([]);
  useVideoFrame({ videoRef, url, fps, startFrame: 0, onFrame });

  const pointAt = (e: React.PointerEvent<HTMLDivElement>): Point => normalizePoint(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());

  const start = (e: React.PointerEvent<HTMLDivElement>) => {
    const v = videoRef.current;
    if (!v || !e.isPrimary || e.button !== 0) return;
    gesture.current = { points: [pointAt(e)], wasPlaying: !v.paused };
    if (!canDraw) return;
    v.pause();
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const now = gesture.current;
    if (!canDraw || !now || !e.isPrimary) return;
    const points = [...now.points, pointAt(e)];
    gesture.current = { ...now, points };
    setStroke(points);
  };
  const drop = () => {
    gesture.current = null;
    setStroke([]);
  };
  const end = () => {
    const v = videoRef.current;
    const done = gesture.current;
    drop();
    if (!v || !done) return;
    const circle = canDraw ? circleAround(done.points) : null;
    if (circle) onDraft({ ...circle, frame: frameAtTime(v.currentTime, fps) });
    else if (done.wasPlaying) v.pause();
    else void v.play().catch(() => undefined); // the browser refused; the play button is still there
  };

  return (
    <div className="relative aspect-[9/16] w-full select-none overflow-hidden rounded-2xl bg-navy-950 shadow-elevated">
      <video ref={videoRef} src={url} playsInline preload="auto" disablePictureInPicture aria-label={title} className="absolute inset-0 size-full object-cover" />
      <div
        role="presentation"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={drop}
        className={cn("absolute inset-0", canDraw ? "cursor-crosshair touch-none" : "cursor-pointer")}
      >
        <PhoneCovers on={phoneView} />
        {stroke.length > 1 ? (
          <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
            {/* A dark line under the light one, so it shows on any picture. */}
            {["stroke-navy-950/60 [stroke-width:7px]", "stroke-white [stroke-width:3.5px]"].map((c) => (
              <polyline key={c} points={stroke.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className={c} />
            ))}
          </svg>
        ) : null}
        {pinsNear(notes, frame).map((n) => (n.w && n.h && !isWholeFrame(n) ? <Ring key={n.id} circle={{ x: n.x, y: n.y, w: n.w, h: n.h }} label={n.pin} /> : null))}
        {draft && draft.frame === frame && !isWholeFrame(draft) ? <Ring circle={draft} label={nextPin} /> : null}
      </div>
    </div>
  );
}

function Ring({ circle, label }: { circle: Circle; label: number | null }) {
  return (
    <span
      style={{ left: `${(circle.x - circle.w / 2) * 100}%`, top: `${(circle.y - circle.h / 2) * 100}%`, width: `${circle.w * 100}%`, height: `${circle.h * 100}%` }}
      className="pointer-events-none absolute rounded-[50%] border-[3px] border-white shadow-[0_0_0_2px_rgb(10_14_31/0.55),inset_0_0_0_2px_rgb(10_14_31/0.35)]"
    >
      <span className="absolute -top-3 left-1/2 grid size-6 -translate-x-1/2 place-items-center rounded-full bg-accent text-[13px] font-semibold tabular-nums text-white ring-2 ring-white">{label}</span>
    </span>
  );
}
