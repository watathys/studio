"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatTime } from "@lore/shared";
import { Button } from "@/components/ui/button";
import type { HitInfo, PinDraft } from "./types";

type Props = {
  draft: PinDraft;
  pin: number;
  renderId: string;
  fps: number;
  /** Saves the note. Returns an error message, or null when it worked. */
  onSave: (text: string) => Promise<string | null>;
  onCancel: () => void;
};

const label = (hit: HitInfo | null | "none") => {
  if (hit === null) return "Finding what is here…";
  if (hit === "none") return "";
  if (hit.object_name) return `On ${hit.object_name.replace(/@.*$/, "")} · shot ${hit.shot_id}`;
  return `Shot ${hit.shot_id} (nothing in particular here)`;
};

/**
 * The note box next to a new pin. Below the pin in the top half of the picture, above it in the bottom half,
 * and always inside the picture. Enter saves, Shift+Enter is a new line, Escape drops the pin.
 */
export function NoteBox({ draft, pin, renderId, fps, onSave, onCancel }: Props) {
  const [text, setText] = useState("");
  const [hit, setHit] = useState<HitInfo | null | "none">(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => area.current?.focus({ preventScroll: false }), []);

  // Ask the renderer's hit map what is under the pin, so the note says what it is about.
  useEffect(() => {
    setHit(null);
    const ctrl = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const q = new URLSearchParams({ render: renderId, frame: String(draft.frame), x: draft.x.toFixed(4), y: draft.y.toFixed(4) });
        const res = await fetch(`/api/hit?${q}`, { signal: ctrl.signal });
        setHit(res.ok ? ((await res.json()) as HitInfo) : "none");
      } catch {
        if (!ctrl.signal.aborted) setHit("none");
      }
    }, 120);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [renderId, draft.frame, draft.x, draft.y]);

  const save = async () => {
    if (pending) return;
    if (!text.trim()) {
      setError("Write what should change.");
      area.current?.focus();
      return;
    }
    setPending(true);
    setError(null);
    const problem = await onSave(text);
    if (problem) {
      setError(problem);
      setPending(false);
    }
  };

  const below = draft.y < 0.55;
  return (
    <div
      role="dialog"
      aria-label={`Note for pin ${pin}`}
      onClick={(e) => e.stopPropagation()}
      style={{
        left: `clamp(0.5rem, calc(${draft.x * 100}% - 8.5rem), calc(100% - 17.5rem))`,
        ...(below ? { top: `calc(${draft.y * 100}% + 1.5rem)` } : { bottom: `calc(${(1 - draft.y) * 100}% + 1.5rem)` }),
      }}
      className="absolute z-10 w-[min(17rem,calc(100%-1rem))] rounded-xl border-2 border-foreground bg-card p-3 text-card-foreground shadow-xl"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Pin {pin} · {formatTime(draft.frame, fps)}
      </p>
      <p className="mb-2 min-h-4 truncate text-xs text-muted-foreground" aria-live="polite">
        {label(hit)}
      </p>
      <textarea
        ref={area}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void save();
          } else if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
          }
        }}
        rows={3}
        maxLength={2000}
        placeholder="What should change here?"
        aria-label="Note"
        className="w-full resize-none rounded-md border-2 border-input bg-background px-3 py-2 text-base focus-visible:border-foreground"
      />
      {error && (
        <p role="alert" className="mt-1 text-xs font-semibold text-destructive">
          {error}
        </p>
      )}
      <div className="mt-2 flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="button" size="sm" onClick={() => void save()} disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Save note
        </Button>
      </div>
    </div>
  );
}
