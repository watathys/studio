// Pure helpers for the review page: frames and time, which shot is on screen, and the notes of a hook.
// Kept free of React and the DOM so the rules (frame maths, shared body notes, pin numbers) are testable.
import { z } from "zod";
import { stepLabel, type JobView } from "./render-view";
import { WhatChangedSchema } from "./schemas/changes";
import { Id, type HookLetter } from "./schemas/db/common";
import type { JobStatus } from "./schemas/db/jobs";

/** One shot placed on the rendered video of one hook: frames [a, b). */
export type ReviewShot = { id: string; a: number; b: number; part: string };

export type ReviewTimeline = {
  hook: HookLetter;
  fps: number;
  totalFrames: number;
  /** Frames the hook runs; the shared body starts here. */
  hookFrames: number;
  shots: ReviewShot[];
};

/** A note as the page holds it. `renderId` says which hook's video it was written on. */
export type ReviewNote = {
  id: string;
  renderId: string;
  hook: HookLetter;
  frame: number;
  /** The point it is about, or the middle of the circle: 0..1 of the frame. */
  x: number;
  y: number;
  /** The size of the circle, 0..1 of the frame. Null for a pin; the whole frame (1 by 1) for a note about no place in particular. */
  w: number | null;
  h: number | null;
  shotId: string;
  objectId: string | null;
  note: string;
  kind: "pin" | "shot";
  status: "open" | "applied" | "dismissed";
  createdAt: string;
};

/** A note placed on one hook's video. The body is one clip shared by all five hooks, so body notes show on every tab. */
export type HookNote = ReviewNote & {
  /** Where it sits on THIS hook's video (a body note is moved by the difference in hook length). */
  frame: number;
  /** Written on this hook's video (false: written on another hook, about the shared body). */
  own: boolean;
  /** 1, 2, 3 ... in the order the pins were dropped; null for whole-shot notes, which have no pin. */
  pin: number | null;
};

/** The query of `/api/hit`, and the body of "add a note": where on which frame of which render. */
export const HitQuerySchema = z.object({
  render: Id,
  frame: z.coerce.number().int().min(0).max(100_000),
  x: z.coerce.number().min(0).max(1),
  y: z.coerce.number().min(0).max(1),
});

/** A circle on the frame: its middle and its size, all 0..1 of the frame. */
export type Circle = { x: number; y: number; w: number; h: number };

/** "Add a note" in a brand's Review: the circle, on which frame of which render. */
export const CircleNoteSchema = HitQuerySchema.extend({
  w: z.number().gt(0).max(1),
  h: z.number().gt(0).max(1),
});
export type CircleNoteInput = z.input<typeof CircleNoteSchema>;

/** For a note that is not about one place in the picture. */
export const WHOLE_FRAME: Readonly<Circle> = { x: 0.5, y: 0.5, w: 1, h: 1 };
export const isWholeFrame = (c: { w: number | null; h: number | null }): boolean => c.w === 1 && c.h === 1;

export const NoteTextSchema = z.string().trim().min(1, "Write what should change.").max(2000, "Keep a note under 2000 characters.");

/** `jobs.payload` of a `revise` job ("Apply N notes"): the version the notes were written on, and which notes. */
export const ReviseJobPayloadSchema = z.object({
  shot_list_version: z.number().int().min(1),
  note_ids: z.array(Id).min(1).max(200),
});
export type ReviseJobPayload = z.infer<typeof ReviseJobPayloadSchema>;

/** `jobs.result` of a finished `revise` job. */
export const ReviseJobResultSchema = z.object({
  /** The new shot list version the notes produced. */
  version: z.number().int().min(1),
  applied: z.number().int().nonnegative(),
  /** Notes the model could not act on (they stay open, with the reason). */
  skipped: z.array(z.object({ note_id: Id, reason: z.string() })).default([]),
  /** What changed, as saved with the version. */
  changes: WhatChangedSchema.optional(),
});
export type ReviseJobResult = z.infer<typeof ReviseJobResultSchema>;

// ------------------------------------------------------------ frames, time --
export const clampFrame = (frame: number, totalFrames: number): number =>
  Math.max(0, Math.min(Math.max(0, totalFrames - 1), Math.round(frame)));

/**
 * Where to seek to show `frame`: the middle of it, so rounding can never land on a neighbour.
 * (Seeking to exactly frame / fps can show the frame before on some browsers.)
 */
export const seekTime = (frame: number, fps: number): number => (frame + 0.5) / fps;

/** The frame a presentation timestamp (`requestVideoFrameCallback`'s `mediaTime`) belongs to. */
export const frameOfMediaTime = (mediaTime: number, fps: number): number => Math.round(mediaTime * fps);

/** The frame on screen at `currentTime` (fallback when requestVideoFrameCallback is missing). */
export const frameAtTime = (currentTime: number, fps: number): number => Math.floor(currentTime * fps + 1e-4);

export const stepFrame = (frame: number, delta: number, totalFrames: number): number => clampFrame(frame + delta, totalFrames);

/** `0:12.3`: minutes, seconds and tenths. */
export function formatTime(frame: number, fps: number): string {
  const s = Math.max(0, frame) / fps;
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
}

/** The pointer position inside a box as 0..1 on both axes. */
export function normalizePoint(clientX: number, clientY: number, box: { left: number; top: number; width: number; height: number }): { x: number; y: number } {
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  return { x: clamp(box.width > 0 ? (clientX - box.left) / box.width : 0), y: clamp(box.height > 0 ? (clientY - box.top) / box.height : 0) };
}

/** Smaller than this (a part of the frame) and it was a click, not a circle. */
const MIN_DRAWN = 0.02;
/** A circle is never drawn smaller than this, so there is something to see. */
const MIN_CIRCLE = 0.06;

/** The circle around a line drawn by hand, or null when it was only a click. */
export function circleAround(points: readonly { x: number; y: number }[]): Circle | null {
  if (points.length < 2) return null;
  const span = (values: number[]) => ({ low: Math.min(...values), high: Math.max(...values) });
  const [x, y] = [span(points.map((p) => p.x)), span(points.map((p) => p.y))];
  if (x.high - x.low < MIN_DRAWN && y.high - y.low < MIN_DRAWN) return null;
  const size = (s: { low: number; high: number }) => Math.max(MIN_CIRCLE, s.high - s.low);
  return { x: (x.low + x.high) / 2, y: (y.low + y.high) / 2, w: size(x), h: size(y) };
}

// ------------------------------------------------------------------- shots --
/** The shot on screen at `frame` (before the first shot: the first; after the last: the last). */
export function shotAt(tl: ReviewTimeline, frame: number): ReviewShot | undefined {
  return tl.shots.find((s) => frame >= s.a && frame < s.b) ?? (frame < (tl.shots[0]?.a ?? 0) ? tl.shots[0] : tl.shots[tl.shots.length - 1]);
}

// ------------------------------------------------------------------- notes --
/** The same note on another hook's video, or null when that hook does not show the note's shot. */
export function mapNoteFrame(note: Pick<ReviewNote, "frame" | "shotId" | "hook">, from: ReviewTimeline, to: ReviewTimeline): number | null {
  if (from.hook === to.hook) return note.frame;
  const a = from.shots.find((s) => s.id === note.shotId);
  const b = to.shots.find((s) => s.id === note.shotId);
  if (!a || !b) return null;
  const moved = note.frame - a.a + b.a;
  return Math.max(b.a, Math.min(b.b - 1, moved));
}

/** Every note this hook's video shows, in video order. `timelines` holds the five hooks' timelines. */
export function notesForHook(notes: ReviewNote[], timelines: Partial<Record<HookLetter, ReviewTimeline>>, hook: HookLetter): HookNote[] {
  const to = timelines[hook];
  if (!to) return [];
  const byCreated = [...notes].sort((p, q) => p.createdAt.localeCompare(q.createdAt) || p.id.localeCompare(q.id));
  let pin = 0;
  const out: HookNote[] = [];
  for (const n of byCreated) {
    const from = timelines[n.hook];
    const frame = from ? mapNoteFrame(n, from, to) : null;
    if (frame === null) continue;
    out.push({ ...n, frame, own: n.hook === hook, pin: n.kind === "pin" ? ++pin : null });
  }
  return out.sort((p, q) => p.frame - q.frame || p.createdAt.localeCompare(q.createdAt));
}

export const openNotes = <T extends Pick<ReviewNote, "status">>(notes: T[]): T[] => notes.filter((n) => n.status === "open");

/** Open notes per shot id (for the badges under the shot thumbnails). */
export function noteCountsByShot(notes: HookNote[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const n of openNotes(notes)) out[n.shotId] = (out[n.shotId] ?? 0) + 1;
  return out;
}

/** Pins to draw while the video is at `frame`: the ones dropped within `radius` frames of it. */
export const pinsNear = (notes: HookNote[], frame: number, radius = 4): HookNote[] =>
  notes.filter((n) => n.pin !== null && Math.abs(n.frame - frame) <= radius);

// ---------------------------------------------------------------- versions --
/** The version to show: the one asked for if it has a video, otherwise the newest that has one. */
export function pickVersion(versions: number[], wanted: number | null | undefined): number | null {
  if (wanted != null && versions.includes(wanted)) return wanted;
  return versions.length ? Math.max(...versions) : null;
}

/** The version to compare with by default: the one before `current`, or the next one when `current` is the first. */
export function defaultCompare(versions: number[], current: number): number | null {
  const sorted = [...versions].sort((a, b) => a - b);
  const before = sorted.filter((v) => v < current).pop();
  return before ?? sorted.find((v) => v > current) ?? null;
}

// ---------------------------------------------------------------- activity --
/** The `revise` job ("Apply notes") as the page shows it. */
export type ReviseView = { id: string; status: JobStatus; createdAt: string; error: string | null; /** What the job says it is doing now, from `jobs.progress`. */ label: string | null };

/** A job that has "run" longer than this is a leftover of a crash, not work in progress. */
const STALE_MS = 2 * 60 * 60 * 1000;

/**
 * Is the pipeline working on this project (applying notes, then drawing the new version)? `label` is what to show.
 * While it is, the page holds back "Apply" and "Approve" so a new version is never started on top of another.
 */
export function reviewActivity(jobs: JobView[], revise: ReviseView | null, nowMs: number): { busy: boolean; label: string | null; failed: string | null } {
  const fresh = (createdAt: string) => nowMs - Date.parse(createdAt) < STALE_MS;
  const live = (status: JobStatus) => status === "queued" || status === "running";
  const active: { createdAt: string; label: string }[] = [];
  if (revise && live(revise.status) && fresh(revise.createdAt)) {
    active.push({ createdAt: revise.createdAt, label: revise.status === "queued" ? "Applying your notes: waiting to start" : (revise.label ?? "Applying your notes…") });
  }
  for (const j of jobs) if (j.type !== "notify" && live(j.status) && fresh(j.createdAt)) active.push({ createdAt: j.createdAt, label: stepLabel(j.type, j) });
  active.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const newerJob = (revise ? jobs.some((j) => j.createdAt > revise.createdAt) : false);
  const failed = revise && revise.status === "failed" && !newerJob && fresh(revise.createdAt) ? (revise.error ?? "Applying the notes failed.") : null;
  return { busy: active.length > 0, label: active[0]?.label ?? null, failed };
}
