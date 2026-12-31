"use client";

import { useId, useState } from "react";
import { Bookmark, Check, X } from "lucide-react";
import { notesOf, PURPOSES, type BrandItem, type ContentKind } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

/** The writers refuse a build-in-public clip with less than this to go on. */
const MIN_NOTE = 10;
const MAX_NOTE = 2000;

/** What kind of video it is, in a word or two. */
const KIND: Record<ContentKind, string> = { history_story: "True story", howto: "Tips", explainer: "How it works", build_in_public: "Behind the scenes" };

type Props = {
  item: BrandItem;
  busy: boolean;
  error: string | null;
  onApprove: (founderNote?: string) => void;
  onReject: () => void;
  /** Left out once the idea is saved. */
  onSave?: (founderNote?: string) => void;
};

/** One video idea to say yes or no to. */
export function IdeaCard({ item, busy, error, onApprove, onReject, onSave }: Props) {
  const { spoken, sources } = notesOf(item);
  const isAd = item.purpose === "spec_ad";
  const needsNote = item.kind === "build_in_public";
  const [note, setNote] = useState(item.founder_note);
  const [asked, setAsked] = useState(false);
  const noteId = useId();
  const missing = needsNote && note.trim().length < MIN_NOTE;

  const approve = () => {
    if (missing) {
      setAsked(true);
      document.getElementById(noteId)?.focus();
      return;
    }
    onApprove(needsNote ? note : undefined);
  };

  return (
    <article aria-labelledby={`${noteId}-title`} className="flex h-full flex-col rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-6">
      <p className="text-[13px] text-ink-muted">
        <span className="font-medium text-accent">{isAd ? "Spec ad" : KIND[item.kind]}</span>
        {item.purpose && !isAd ? <span> · {PURPOSES[item.purpose].label}</span> : null}
      </p>
      <h2 id={`${noteId}-title`} className="mt-1.5 font-serif text-[22px] leading-snug tracking-[-0.01em] text-navy-950 [text-wrap:balance]">
        {item.title}
      </h2>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-secondary">{item.idea}</p>
      {spoken ? (
        <p className="mt-3 text-[15px] leading-relaxed text-ink">
          <span className="text-ink-muted">First words: </span>“{spoken}”
        </p>
      ) : null}

      {sources[0] ? (
        <p className="mt-3 text-[13px] text-ink-muted">
          It really happened:{" "}
          <a href={sources[0].url} target="_blank" rel="noopener noreferrer" className="underline">
            {sources[0].title || "read the story"}
          </a>
        </p>
      ) : null}

      {needsNote ? (
        <div className="mt-4 space-y-1.5">
          <label htmlFor={noteId} className="block text-sm font-semibold text-ink">
            What really happened?
          </label>
          <Textarea
            id={noteId}
            value={note}
            rows={3}
            maxLength={MAX_NOTE}
            aria-invalid={asked && missing}
            aria-describedby={`${noteId}-hint`}
            onChange={(e) => setNote(e.target.value)}
            placeholder="This week I shipped… It broke when… A customer told me…"
          />
          <p id={`${noteId}-hint`} className={asked && missing ? "text-sm text-risk-caution" : "text-sm text-ink-secondary"}>
            {asked && missing ? "Write a sentence or two first. This video is made from your note and nothing else." : "The video is made from this and nothing else."}
          </p>
        </div>
      ) : null}

      <div className="mt-auto pt-5">
        {error ? (
          <p role="alert" className="mb-3 text-sm text-risk-caution">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={busy} onClick={approve} aria-label={`Approve: ${item.title}`}>
            <Check aria-hidden />
            Approve
          </Button>
          {onSave ? (
            <Button type="button" variant="outline" disabled={busy} onClick={() => onSave(needsNote ? note : undefined)} aria-label={`Save for later: ${item.title}`}>
              <Bookmark aria-hidden />
              Save for later
            </Button>
          ) : null}
          <Button type="button" variant="outline" disabled={busy} onClick={onReject} aria-label={`Reject: ${item.title}`}>
            <X aria-hidden />
            Reject
          </Button>
        </div>
      </div>
    </article>
  );
}
