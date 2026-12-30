"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  defaultCompare,
  frameAtTime,
  HOOK_LETTERS,
  JobProgressSchema,
  mapNoteFrame,
  noteCountsByShot,
  notesForHook,
  openNotes,
  reviewActivity,
  seekTime,
  shotAt,
  stepFrame,
  toJobView,
  upsertJob,
  type HookLetter,
  type JobEventRow,
  type JobView,
  type ReviewNote,
  type ReviewTimeline,
  type ReviseView,
} from "@lore/shared";
import { addPinNote, addShotNote, applyNotes, approveAndRender, deleteNote } from "@/app/app/projects/[id]/review/actions";
import { subscribeLive } from "@/lib/supabase/live";
import { ActionBar } from "./action-bar";
import { ComparePlayer } from "./compare-player";
import { FramePlayer } from "./frame-player";
import { HookTabs } from "./hook-tabs";
import { NoteBox } from "./note-box";
import { NotesSidebar } from "./notes-sidebar";
import { PhoneViewToggle } from "./phone-view";
import { PlayerControls } from "./player-controls";
import { ShotStrip } from "./shot-strip";
import type { PinDraft, ReviewState } from "./types";
import { useReviewKeys } from "./use-review-keys";
import { useSyncedVideo } from "./use-synced-video";

type Props = { projectId: string; state: ReviewState; initialHook: HookLetter; canPro: boolean };

const GAP = "0.75rem";
/** The player is as tall as fits next to the rest of the page, never wider than its column. */
const fit = (n: number) => `min(100%, calc((100dvh - var(--review-chrome)) * 9 / 16 * ${n} + ${GAP} * ${n - 1}))`;

export function ReviewWorkspace({ projectId, state, initialHook, canPro }: Props) {
  const router = useRouter();
  const [switching, startSwitch] = useTransition();

  const timelines = useMemo(() => {
    const out: Partial<Record<HookLetter, ReviewTimeline>> = {};
    for (const h of state.hooks) out[h.hook] = h.timeline;
    return out;
  }, [state.hooks]);

  const [phoneView, setPhoneView] = useState(false);
  const [hook, setHook] = useState<HookLetter>(initialHook);
  const current = state.hooks.find((h) => h.hook === hook) ?? state.hooks[0]!;
  const timeline = current.timeline;

  const [notes, setNotes] = useState<ReviewNote[]>(state.notes);
  useEffect(() => setNotes(state.notes), [state.notes]);
  const [jobs, setJobs] = useState<JobView[]>(state.jobs);
  const [revise, setRevise] = useState<ReviseView | null>(state.revise);
  useEffect(() => {
    setJobs(state.jobs);
    setRevise(state.revise);
  }, [state.jobs, state.revise]);

  const [frame, setFrame] = useState(0);
  const [paused, setPaused] = useState(true);
  const [startFrame, setStartFrame] = useState(0);
  const [draft, setDraft] = useState<PinDraft | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [approving, setApproving] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const otherVersions = state.others.map((o) => o.version);
  const [compare, setCompare] = useState<{ on: boolean; version: number | null }>({ on: false, version: defaultCompare([state.version, ...otherVersions], state.version) });
  const compareUrl = compare.on && compare.version !== null ? (state.others.find((o) => o.version === compare.version)?.urls[hook] ?? null) : null;

  const videoRef = useRef<HTMLVideoElement>(null);
  const compareRef = useRef<HTMLVideoElement>(null);
  useSyncedVideo(videoRef, compareRef, compare.on && compareUrl !== null, `${current.url}|${compareUrl}`);

  // ----------------------------------------------------------- the player --
  const onFrame = useCallback((f: number, isPaused: boolean) => {
    setFrame(f);
    setPaused(isPaused);
  }, []);

  const seek = useCallback(
    (target: number) => {
      const v = videoRef.current;
      if (!v) return;
      const f = Math.max(0, Math.min(timeline.totalFrames - 1, Math.round(target)));
      v.pause();
      v.currentTime = seekTime(f, timeline.fps);
      setFrame(f);
      setPaused(true);
    },
    [timeline.fps, timeline.totalFrames],
  );
  const step = useCallback(
    (delta: number) => {
      const v = videoRef.current;
      if (v) seek(stepFrame(frameAtTime(v.currentTime, timeline.fps), delta, timeline.totalFrames));
    },
    [seek, timeline.fps, timeline.totalFrames],
  );
  const toggle = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  }, []);
  useReviewKeys({ onStep: step, onToggle: toggle });

  // A pin belongs to one frame: moving to another drops it.
  useEffect(() => {
    if (draft && draft.frame !== frame) setDraft(null);
  }, [frame, draft]);

  const pickHook = (next: HookLetter) => {
    if (next === hook || !timelines[next]) return;
    // Keep your place: a moment of the shared body is the same moment on every hook.
    const here = shotAt(timeline, frame);
    const mapped = here ? mapNoteFrame({ frame, shotId: here.id, hook }, timeline, timelines[next]!) : null;
    setStartFrame(mapped ?? 0);
    setFrame(mapped ?? 0);
    setPaused(true);
    setDraft(null);
    setActiveNoteId(null);
    setHook(next);
    const q = new URLSearchParams({ v: String(state.version), hook: next });
    window.history.replaceState(null, "", `?${q}`);
  };

  const pickVersion = (v: number) => {
    if (v === state.version) return;
    startSwitch(() => router.replace(`?${new URLSearchParams({ v: String(v), hook })}`, { scroll: false }));
  };

  // ----------------------------------------------------------------- notes --
  const hookNotes = useMemo(() => notesForHook(notes, timelines, hook), [notes, timelines, hook]);
  const counts = useMemo(() => noteCountsByShot(hookNotes), [hookNotes]);
  const remade = useMemo(() => new Set(hookNotes.filter((n) => n.kind === "shot" && n.status === "open").map((n) => n.shotId)), [hookNotes]);
  const tabCounts = useMemo(() => {
    const out: Partial<Record<HookLetter, number>> = {};
    for (const h of HOOK_LETTERS) if (timelines[h]) out[h] = openNotes(notesForHook(notes, timelines, h)).length;
    return out;
  }, [notes, timelines]);
  const openCount = openNotes(notes).length;
  const nextPin = hookNotes.filter((n) => n.pin !== null).length + 1;

  const saveDraft = async (text: string): Promise<string | null> => {
    if (!draft) return null;
    const res = await addPinNote({ renderId: current.renderId, frame: draft.frame, x: draft.x, y: draft.y, note: text });
    if (!res.ok) return res.error;
    setNotes((cur) => [...cur, res.note]);
    setActiveNoteId(res.note.id);
    setDraft(null);
    return null;
  };

  const notesRef = useRef(notes);
  notesRef.current = notes;
  const removeNote = useCallback(async (note: { id: string }) => {
    const raw = notesRef.current.find((n) => n.id === note.id);
    setNotes((cur) => cur.filter((n) => n.id !== note.id));
    setActiveNoteId((id) => (id === note.id ? null : id));
    const res = await deleteNote(note.id);
    if (!res.ok) {
      if (raw) setNotes((cur) => [...cur, raw]);
      setError(res.error);
    }
  }, []);

  const toggleRemake = useCallback(
    async (shotId: string) => {
      setError(null);
      const asked = hookNotes.find((n) => n.kind === "shot" && n.status === "open" && n.shotId === shotId);
      if (asked) return removeNote(asked);
      const res = await addShotNote({ renderId: current.renderId, shotId });
      if (!res.ok) return setError(res.error);
      setNotes((cur) => (cur.some((n) => n.id === res.note.id) ? cur : [...cur, res.note]));
    },
    [hookNotes, current.renderId, removeNote],
  );

  const openNote = useCallback(
    (n: { id: string; frame: number }) => {
      setActiveNoteId(n.id);
      seek(n.frame);
    },
    [seek],
  );

  // ---------------------------------------------- applying, approving, jobs --
  useEffect(() => {
    return subscribeLive((supabase) =>
      supabase
        .channel(`review-${projectId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "jobs", filter: `project_id=eq.${projectId}` }, (e) => {
          if (e.eventType === "DELETE") return;
          const row = e.new as JobEventRow & { result?: { error?: string } | null };
          setNow(Date.now());
          if (row.type === "revise") {
            setRevise({ id: row.id, status: row.status as ReviseView["status"], createdAt: row.created_at, error: row.result?.error ?? null, label: JobProgressSchema.safeParse(row.progress).data?.label ?? null });
            return;
          }
          const view = toJobView(row);
          if (view) setJobs((cur) => upsertJob(cur, view));
        })
    );
  }, [projectId]);

  const activity = reviewActivity(jobs, revise, now);
  const wasBusy = useRef(activity.busy);
  useEffect(() => {
    // When the work ends, fetch the new version (and the notes marked applied).
    if (wasBusy.current && !activity.busy) router.refresh();
    wasBusy.current = activity.busy;
  }, [activity.busy, router]);

  const apply = async () => {
    setError(null);
    setApplying(true);
    const res = await applyNotes(projectId, state.version);
    setApplying(false);
    if (!res.ok) return setError(res.error);
    setNow(Date.now());
    setRevise({ id: "pending", status: "queued", createdAt: new Date().toISOString(), error: null, label: null });
    router.refresh();
  };

  const approve = async (resolution: "1080x1920" | "1440x2560") => {
    setError(null);
    setApproving(true);
    const res = await approveAndRender(projectId, state.version, resolution);
    if (!res.ok) {
      setApproving(false);
      return setError(res.error);
    }
    router.push(`/app/projects/${projectId}`);
  };

  const newest = Math.max(...state.versions);
  const approveBlocked =
    state.version === state.latestListVersion
      ? null
      : state.versions.includes(state.latestListVersion)
        ? `The final is made from the newest version. Open v${state.latestListVersion} to approve it.`
        : `v${state.latestListVersion} is still being made. Approve it when it is ready.`;

  const available = new Set(state.hooks.map((h) => h.hook));
  const width = compare.on ? fit(2) : fit(1);

  return (
    <div className="[--review-chrome:25rem] lg:[--review-chrome:23rem]" aria-busy={switching}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className={`min-w-0 space-y-3 transition-opacity ${switching ? "opacity-50" : ""}`}>
          <HookTabs current={hook} available={available} counts={tabCounts} onPick={pickHook} />

          <div className="mx-auto flex items-start gap-3" style={{ width }}>
            <div className="min-w-0 flex-1">
              <FramePlayer
                videoRef={videoRef}
                url={current.url}
                fps={timeline.fps}
                startFrame={startFrame}
                notes={hookNotes}
                frame={frame}
                draft={draft}
                nextPin={nextPin}
                activeNoteId={activeNoteId}
                phoneView={phoneView}
                onFrame={onFrame}
                onDraft={(d) => {
                  setActiveNoteId(null);
                  setDraft({ ...d, frame });
                }}
                onSelectNote={(id) => setActiveNoteId(id)}
              >
                {draft && (
                  <NoteBox draft={draft} pin={nextPin} renderId={current.renderId} fps={timeline.fps} onSave={saveDraft} onCancel={() => setDraft(null)} />
                )}
              </FramePlayer>
              {compare.on && <p className="mt-1 text-center text-sm font-semibold">v{state.version}</p>}
            </div>
            {compare.on && <ComparePlayer videoRef={compareRef} url={compareUrl} label={compare.version ? `v${compare.version}` : ""} />}
          </div>

          <div className="mx-auto" style={{ width }}>
            <PlayerControls frame={frame} totalFrames={timeline.totalFrames} fps={timeline.fps} paused={paused} onToggle={toggle} onStep={step} onSeek={seek} />
            <p className="mt-2 text-xs text-muted-foreground">
              <span className="hidden md:inline">← → step one frame (Shift: ten) · Space plays and pauses · </span>
              Pause, then {paused ? "click" : "tap or click"} the picture where something is wrong.
            </p>
            <PhoneViewToggle on={phoneView} onChange={setPhoneView} />
          </div>

          <ShotStrip timeline={timeline} thumbs={state.thumbs} counts={counts} remade={remade} frame={frame} onSeek={seek} onRemake={toggleRemake} />
        </div>

        <aside className="min-w-0 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-10rem)] lg:self-start lg:overflow-y-auto" aria-label="Notes">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Notes · hook {hook} · {openNotes(hookNotes).length}
          </h2>
          <NotesSidebar notes={hookNotes} thumbs={state.thumbs} fps={timeline.fps} activeNoteId={activeNoteId} onOpen={openNote} onDelete={removeNote} />
        </aside>
      </div>

      <ActionBar
        version={state.version}
        versions={state.versions}
        onVersion={pickVersion}
        compareOn={compare.on}
        compareVersion={compare.version}
        compareChoices={otherVersions}
        onToggleCompare={() => setCompare((c) => ({ on: !c.on, version: c.version ?? defaultCompare([state.version, ...otherVersions], state.version) }))}
        onCompareVersion={(v) => setCompare({ on: true, version: v })}
        openCount={openCount}
        onApply={apply}
        applying={applying}
        approveBlocked={approveBlocked}
        canPro={canPro}
        approving={approving}
        onApprove={approve}
        activity={activity.label}
        failure={activity.failed}
        newerVersion={newest > state.version ? newest : null}
        onOpenNewer={() => pickVersion(newest)}
        error={error}
      />
    </div>
  );
}
