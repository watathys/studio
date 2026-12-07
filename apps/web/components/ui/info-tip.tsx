"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const GAP = 8;
const EDGE = 12;

/**
 * A small "i" in a circle. The longer explanation opens when it is hovered, focused (keyboard) or tapped, so the page
 * itself can stay short. The note is placed against the screen, so it never runs off the edge.
 */
export function InfoTip({
  children,
  label = "More information",
  side = "bottom",
  className,
}: {
  children: React.ReactNode;
  label?: string;
  side?: "top" | "bottom";
  /** Kept for the places that still say where the note should lean; it now always stays inside the screen. */
  align?: "start" | "center" | "end";
  className?: string;
}) {
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const note = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !button.current || !note.current) return setPos(null);
    const b = button.current.getBoundingClientRect();
    const w = note.current.offsetWidth;
    const h = note.current.offsetHeight;
    const left = Math.max(EDGE, Math.min(b.left + b.width / 2 - w / 2, window.innerWidth - w - EDGE));
    const below = b.bottom + GAP;
    const above = b.top - h - GAP;
    const top = side === "bottom" ? (below + h > window.innerHeight - EDGE && above > EDGE ? above : below) : above < EDGE ? below : above;
    setPos({ left, top });
  }, [open, side]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && close();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  return (
    <span
      ref={root}
      className={cn("relative inline-flex align-middle", className)}
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
    >
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-describedby={id}
        aria-expanded={open}
        onClick={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] border-current text-[11px] font-black leading-none text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground"
      >
        <span aria-hidden className="-mt-px font-serif italic">
          i
        </span>
      </button>
      <span
        ref={note}
        role="tooltip"
        id={id}
        style={pos ? { left: pos.left, top: pos.top } : undefined}
        className={cn(
          "pointer-events-none fixed z-50 w-64 max-w-[calc(100vw-1.5rem)] rounded-md bg-foreground px-3 py-2 text-left text-sm font-normal leading-snug text-background shadow-lg transition-opacity duration-150",
          open && pos ? "opacity-100" : "invisible opacity-0",
        )}
      >
        {children}
      </span>
    </span>
  );
}
