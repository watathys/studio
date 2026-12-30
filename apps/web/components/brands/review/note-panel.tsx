"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { formatTime, isWholeFrame, type HookNote } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { CircleDraft } from "./circle-player";

const MAX_NOTE = 2000;

type FormProps = {
  draft: CircleDraft;
  pin: number;
  fps: number;
  /** Saves the note. Returns what went wrong, or null. */
  onSave: (text: string) => Promise<string | null>;
  onCancel: () => void;
};

/** What should change about the circle that was just drawn. */
export function NoteForm({ draft, pin, fps, onSave, onCancel }: FormProps) {
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Drawing a new circle while the box is open moves the same note, so what was typed stays.
  useEffect(() => area.current?.focus(), [draft]);

  const save = async () => {
    if (pending) return;
    if (!text.trim()) {
      setError("Write what should change first.");
      area.current?.focus();
      return;
    }
    setPending(true);
    setError(await onSave(text));
    setPending(false);
  };

  return (
    <form
      className="space-y-2 rounded-2xl border border-accent-border bg-accent-subtle p-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label htmlFor={id} className="block text-sm font-semibold text-ink">
        {isWholeFrame(draft) ? "What should change?" : `What is wrong in circle ${pin}?`} <span className="font-normal tabular-nums text-ink-secondary">at {formatTime(draft.frame, fps)}</span>
      </label>
      <Textarea
        id={id}
        ref={area}
        value={text}
        rows={3}
        maxLength={MAX_NOTE}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        placeholder={isWholeFrame(draft) ? "The music is too loud. Slow down the ending." : "I don't want this here. Make it smaller."}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onCancel();
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void save();
        }}
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-risk-caution">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save note"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

type ListProps = { notes: readonly HookNote[]; fps: number; busyId: string | null; onGo: (note: HookNote) => void; onRemove: (note: HookNote) => void };

/** The notes so far. A note goes to its moment in the video. */
export function NoteList({ notes, fps, busyId, onGo, onRemove }: ListProps) {
  return (
    <ol className="divide-y divide-border-subtle border-y border-border-subtle">
      {notes.map((n) => (
        <li key={n.id} className="flex items-start gap-1">
          <button type="button" onClick={() => onGo(n)} className="flex min-h-11 min-w-0 flex-1 items-start gap-3 rounded-lg py-3 text-left hover:bg-canvas-subtle">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-[13px] font-semibold tabular-nums text-white">{n.pin}</span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-[15px] leading-snug text-ink">{n.note}</span>
            <span className="shrink-0 pt-0.5 text-[13px] tabular-nums text-ink-muted">{formatTime(n.frame, fps)}</span>
          </button>
          <button
            type="button"
            disabled={busyId === n.id}
            onClick={() => onRemove(n)}
            aria-label={`Delete note ${n.pin}`}
            className="grid size-11 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-canvas-subtle hover:text-risk-caution disabled:opacity-50"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        </li>
      ))}
    </ol>
  );
}
