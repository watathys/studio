"use client";

import { RefreshCw, Trash2 } from "lucide-react";
import { memo, useEffect, useRef } from "react";
import { formatTime, type HookNote } from "@lore/shared";
import { cn } from "@/lib/utils";

type Props = {
  notes: HookNote[];
  thumbs: Record<string, string>;
  fps: number;
  activeNoteId: string | null;
  onOpen: (note: HookNote) => void;
  onDelete: (note: HookNote) => void;
};

/** The notes on this hook's video, in video order. Tap a note to jump to its frame. */
function NotesSidebarView({ notes, thumbs, fps, activeNoteId, onOpen, onDelete }: Props) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (!activeNoteId) return;
    list.current?.querySelector<HTMLElement>(`[data-note="${CSS.escape(activeNoteId)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeNoteId]);

  if (notes.length === 0) {
    return (
      <p className="rounded-lg border-2 border-dashed border-input p-4 text-sm text-muted-foreground">
        No notes yet. Pause the video, then click the picture where something is wrong. Or use <strong>Remake this shot</strong> under a shot.
      </p>
    );
  }

  return (
    <ol ref={list} aria-label="Notes" className="space-y-2">
      {notes.map((n) => (
        <li key={n.id} data-note={n.id}>
          <div
            className={cn(
              "flex items-stretch gap-2 rounded-lg border-2 bg-card p-2 transition-colors",
              activeNoteId === n.id ? "border-foreground" : "border-border",
              n.status !== "open" && "opacity-60",
            )}
          >
            <button type="button" onClick={() => onOpen(n)} className="flex min-w-0 flex-1 items-start gap-2 rounded-md text-left" aria-label={`Go to ${n.pin ? `pin ${n.pin}` : "shot note"} at ${formatTime(n.frame, fps)}`}>
              <span className="relative block aspect-[9/16] w-10 shrink-0 overflow-hidden rounded bg-muted">
                {thumbs[n.shotId] && (
                  // eslint-disable-next-line @next/next/no-img-element -- a small data: URI, nothing to optimise
                  <img src={thumbs[n.shotId]} alt="" className="size-full object-cover" draggable={false} />
                )}
                <span className="absolute left-0.5 top-0.5 grid size-5 place-items-center rounded-full border border-white bg-brand text-[11px] font-black text-brand-foreground">
                  {n.pin ?? <RefreshCw className="size-3" aria-label="Remake" />}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs tabular-nums text-muted-foreground">
                  {formatTime(n.frame, fps)} · shot {n.shotId}
                  {n.objectId && ` · ${n.objectId.replace(/@.*$/, "")}`}
                  {!n.own && ` · from hook ${n.hook}`}
                </span>
                <span className="block whitespace-pre-wrap break-words text-sm">{n.note}</span>
                {n.status !== "open" && <span className="mt-0.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">{n.status}</span>}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(n)}
              aria-label={`Delete ${n.pin ? `note ${n.pin}` : "shot note"}`}
              className="grid size-10 shrink-0 place-items-center self-start rounded-full text-muted-foreground hover:bg-accent hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </li>
      ))}
    </ol>
  );
}

export const NotesSidebar = memo(NotesSidebarView);
