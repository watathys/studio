"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Loader2, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StyleCard } from "@/lib/projects/data";

/** Where the style's tile is on screen, and how far into its clip it is. */
export type Origin = { left: number; top: number; width: number; height: number; at: number };

const MOVE_MS = 320;
const BAR = 124; // room under the video for the name and the buttons

/** Where the enlarged video sits: centred, 9:16, as tall as the screen allows. */
function centred(): Omit<Origin, "at"> {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const height = Math.max(240, Math.min(vh - BAR - 32, ((vw - 32) * 16) / 9, 920));
  const width = (height * 9) / 16;
  return { left: (vw - width) / 2, top: (vh - height - BAR) / 2, width, height };
}

/**
 * A style, enlarged. It grows from its tile to the middle of the screen; everything else stays where it is,
 * playing, behind a blur and a dim. "Use this style" or "Go back" sit underneath.
 */
export function StyleExpanded({
  style,
  origin,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  style: StyleCard;
  origin: Origin;
  pending: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [box, setBox] = useState<Omit<Origin, "at">>(origin);
  const [shown, setShown] = useState(false);
  const [muted, setMuted] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);

  // Start on the tile, then move to the middle on the next frame so the browser animates it.
  useLayoutEffect(() => {
    const id = requestAnimationFrame(() => {
      setBox(centred());
      setShown(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const onResize = () => !closing.current && setBox(centred());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.currentTime = origin.at;
    // The click counts as a gesture, so sound is normally allowed. If not, play it muted.
    v.play().catch(() => {
      setMuted(true);
      void v.play().catch(() => undefined);
    });
  }, [origin.at]);

  const close = () => {
    if (pending || closing.current) return;
    closing.current = true;
    setShown(false);
    setBox(origin);
    setTimeout(onClose, MOVE_MS);
  };

  useEffect(() => {
    confirmRef.current?.focus({ preventScroll: true });
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
    // close() only reads refs and props that do not change while the dialog is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ease = "cubic-bezier(0.22, 1, 0.36, 1)";
  return (
    <div role="dialog" aria-modal="true" aria-label={`${style.name} preview`} className="fixed inset-0 z-50">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close the preview"
        onClick={close}
        style={{ transition: `opacity ${MOVE_MS}ms ease` }}
        className={`absolute inset-0 cursor-default bg-black/30 backdrop-blur-md ${shown ? "opacity-100" : "opacity-0"}`}
      />

      <div
        style={{
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
          transition: `left ${MOVE_MS}ms ${ease}, top ${MOVE_MS}ms ${ease}, width ${MOVE_MS}ms ${ease}, height ${MOVE_MS}ms ${ease}`,
        }}
        className="absolute overflow-hidden rounded-lg bg-black shadow-2xl motion-reduce:transition-none"
      >
        {style.previewUrl ? (
          <>
            <video ref={video} src={style.previewUrl} className="size-full object-cover" loop playsInline muted={muted} aria-label={`${style.name} style preview`} />
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Turn the sound on" : "Turn the sound off"}
              className={`absolute bottom-3 right-3 grid size-9 place-items-center rounded-full bg-black/60 text-white transition-opacity hover:bg-black/80 ${shown ? "opacity-100" : "opacity-0"}`}
            >
              {muted ? <VolumeX className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
            </button>
          </>
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-3 bg-secondary p-4 text-center">
            <span className="size-4 rounded-full bg-brand" aria-hidden />
            <p className="text-sm font-semibold text-muted-foreground">The preview for {style.name} is coming soon.</p>
          </div>
        )}
      </div>

      <div
        style={{ left: box.left + box.width / 2, top: box.top + box.height + 16, transition: `opacity ${MOVE_MS}ms ease` }}
        className={`absolute flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col items-center gap-3 ${shown ? "opacity-100" : "opacity-0"}`}
      >
        <p className="text-xl font-black text-white drop-shadow">{style.name}</p>
        {error && (
          <p role="alert" className="text-sm font-semibold text-red-300">
            {error}
          </p>
        )}
        <div className="flex w-full flex-wrap items-center justify-center gap-3">
          <Button variant="outline" disabled={pending} onClick={close} className="border-white bg-black/30 text-white hover:bg-white hover:text-black">
            <ArrowLeft aria-hidden /> Go back
          </Button>
          <Button ref={confirmRef} variant="brand" size="lg" disabled={pending} onClick={onConfirm}>
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
            Use this style
          </Button>
        </div>
      </div>
    </div>
  );
}
