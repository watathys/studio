"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";
import { MessageSquarePlus } from "lucide-react";
import { clampFrame, videoLabel, MAX_REVISION_ROUNDS, seekTime, stepFrame, WHOLE_FRAME, type HookNote } from "@lore/shared";
import { addNote, finish, regenerate, removeNote } from "@/app/app/(shell)/brands/[id]/review/actions";
import { PhoneViewToggle } from "@/components/review/phone-view";
import { PlayerControls } from "@/components/review/player-controls";
import { useReviewKeys } from "@/components/review/use-review-keys";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-helpers";
import type { ReviewVideo as Video } from "@/lib/brands/review";
import { countOf } from "../format";
import { CirclePlayer, type CircleDraft } from "./circle-player";
import { NoteForm, NoteList } from "./note-panel";
import { WhatChangedNote } from "./what-changed";

const OFFLINE = "We could not reach the server. Check your connection and try again.";

/** One finished draft: watch it, circle what is wrong, then make it again with those notes or make the final. */
export function ReviewVideo({ video }: { video: Video }) {
  const { item, timeline } = video;
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  // The link is signed again on every refresh. Keeping the first one keeps the video where it is.
  const [url] = useState(video.url);
  const [beforeUrl] = useState(video.beforeUrl);
  const [showsBefore, setShowsBefore] = useState(false);
  const [phoneView, setPhoneView] = useState(false);
  const [frame, setFrame] = useState(0);
  const [paused, setPaused] = useState(true);
  const [notes, setNotes] = useState(video.notes);
  const [draft, setDraft] = useState<CircleDraft | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const roundsLeft = MAX_REVISION_ROUNDS - item.revision_rounds;
  const canChange = roundsLeft > 0;
  const numbered: HookNote[] = notes.map((n, i) => ({ ...n, own: true, pin: i + 1 }));

  const onFrame = useCallback((f: number, isPaused: boolean) => {
    setFrame(f);
    setPaused(isPaused);
  }, []);
  const seek = useCallback(
    (to: number) => {
      const v = videoRef.current;
      if (!v) return;
      v.pause();
      const f = clampFrame(to, timeline.totalFrames);
      v.currentTime = seekTime(f, timeline.fps);
      setFrame(f);
    },
    [timeline.fps, timeline.totalFrames],
  );
  const step = useCallback((delta: number) => seek(stepFrame(frame, delta, timeline.totalFrames)), [frame, seek, timeline.totalFrames]);
  const toggle = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => setError("The video could not play. Reload the page."));
    else v.pause();
  }, []);
  useReviewKeys({ onStep: step, onToggle: toggle });

  const save = async (text: string): Promise<string | null> => {
    if (!draft) return null;
    const { frame: at, x, y, w, h } = draft;
    const result = await addNote(item.brand_id, item.id, { render: video.renderId, frame: at, x, y, w, h }, text).catch(() => ({ ok: false as const, error: OFFLINE }));
    if (!result.ok) return result.error;
    setNotes((all) => [...all, result.note]);
    setDraft(null);
    return null;
  };

  const remove = async (note: HookNote) => {
    setRemoving(note.id);
    setError(null);
    const result = await removeNote(item.brand_id, item.id, note.id).catch(() => ({ ok: false as const, error: OFFLINE }));
    setRemoving(null);
    if (!result.ok) return setError(result.error);
    setNotes((all) => all.filter((n) => n.id !== note.id));
  };

  const send = (action: (brandId: string, itemId: string) => Promise<ActionResult>) =>
    startTransition(async () => {
      setError(null);
      const result = await action(item.brand_id, item.id).catch(() => ({ ok: false as const, error: OFFLINE }));
      if (result.ok) router.push(`/app/brands/${item.brand_id}/review?side=generating`);
      else setError(result.error);
    });

  const makeFinal = () => {
    if (notes.length && !window.confirm(`Make the final without your ${countOf(notes.length, "note")}? They will not be worked in.`)) return;
    send(finish);
  };

  return (
    <article aria-labelledby={`review-${item.id}`} className="grid gap-8 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-12">
      <div className="mx-auto w-full max-w-[360px] space-y-3 lg:mx-0">
        {showsBefore && beforeUrl ? (
          <video src={beforeUrl} controls playsInline aria-label={`${item.title}, the version before`} className="aspect-[9/16] w-full rounded-2xl bg-navy-950 shadow-elevated" />
        ) : null}
        <div hidden={showsBefore} className="space-y-3">
          <CirclePlayer
            videoRef={videoRef}
            url={url}
            title={item.title}
            fps={timeline.fps}
            frame={frame}
            notes={numbered}
            draft={draft}
            nextPin={notes.length + 1}
            canDraw={canChange && !pending}
            phoneView={phoneView}
            onFrame={onFrame}
            onDraft={setDraft}
          />
          <PlayerControls frame={frame} totalFrames={timeline.totalFrames} fps={timeline.fps} paused={paused} onToggle={toggle} onStep={step} onSeek={seek} />
          <PhoneViewToggle on={phoneView} onChange={setPhoneView} />
        </div>
        {beforeUrl ? (
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => {
              videoRef.current?.pause();
              setShowsBefore((b) => !b);
            }}
          >
            {showsBefore ? "Back to the new version" : "Watch the version before"}
          </Button>
        ) : null}
      </div>

      <div className="min-w-0 max-w-xl space-y-6">
        <header>
          <p className="text-[13px] text-ink-muted">{videoLabel(item)}</p>
          <h2 id={`review-${item.id}`} className="mt-1 font-serif text-[28px] leading-tight tracking-[-0.01em] text-navy-950 [text-wrap:balance]">
            {item.title}
          </h2>
        </header>

        {item.note ? (
          <p role="status" className="rounded-xl bg-risk-review-bg p-4 text-sm text-ink">
            {item.note}
          </p>
        ) : null}

        {video.changes && item.revision_rounds > 0 ? <WhatChangedNote changes={video.changes} /> : null}

        <section aria-label="Your notes" className="space-y-3">
          <div>
            <h3 className="text-[15px] font-semibold text-ink">{canChange ? "Anything you don’t like?" : "Both rounds of changes are used"}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-ink-secondary">
              {canChange ? "Draw a circle around it on the video and write what should change. If you like it as it is, make the final." : "This is the version your final video is made from."}
            </p>
          </div>
          {numbered.length ? <NoteList notes={numbered} fps={timeline.fps} busyId={removing} onGo={(n) => seek(n.frame)} onRemove={(n) => void remove(n)} /> : null}
          {draft ? (
            <NoteForm draft={draft} pin={notes.length + 1} fps={timeline.fps} onSave={save} onCancel={() => setDraft(null)} />
          ) : canChange ? (
            <Button
              type="button"
              variant="ghost"
              className="-ml-3 px-3"
              onClick={() => {
                videoRef.current?.pause();
                setDraft({ ...WHOLE_FRAME, frame });
              }}
            >
              <MessageSquarePlus aria-hidden />
              Write a note without a circle
            </Button>
          ) : null}
        </section>

        <footer className="space-y-3 border-t border-border-subtle pt-5">
          {error ? (
            <p role="alert" className="text-sm text-risk-caution">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {canChange ? (
              <Button type="button" variant={notes.length ? "default" : "outline"} disabled={pending || !notes.length || Boolean(draft)} onClick={() => send(regenerate)}>
                {notes.length ? `Regenerate with ${countOf(notes.length, "note")}` : "Regenerate"}
              </Button>
            ) : null}
            <Button type="button" variant={canChange && notes.length ? "outline" : "default"} disabled={pending || Boolean(draft)} onClick={makeFinal}>
              {pending ? "Starting…" : "Make the final"}
            </Button>
          </div>
          {canChange ? (
            <p className="text-sm text-ink-secondary">
              {roundsLeft === 1 ? "This is your last round of changes. After it, you make the final." : `You can regenerate this video ${roundsLeft} times.`}
              {notes.length ? "" : " Add a note first."}
            </p>
          ) : null}
        </footer>
      </div>
    </article>
  );
}
