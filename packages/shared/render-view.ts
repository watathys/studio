// What the project page shows of the render pipeline, built from `jobs` and `render_shots` rows.
// Pure: the page feeds it the rows it loaded and every Realtime event, so it is testable without a browser.
import type { JobStatus } from "./schemas/db/jobs";
import { JobProgressSchema, QaJobResultSchema, type JobProgress, type QaJobResult } from "./schemas/render";

export const STEP_TYPES = ["plan", "sound", "render", "qa", "notify"] as const;
export type StepType = (typeof STEP_TYPES)[number];

/** The columns of a `jobs` row the page needs (also what a Realtime event carries). */
export type JobEventRow = {
  id: string;
  type: string;
  status: string;
  created_at: string;
  progress?: unknown;
  result?: unknown;
  payload?: unknown;
};

export type JobView = {
  id: string;
  type: StepType;
  status: JobStatus;
  createdAt: string;
  progress: JobProgress | null;
  error: string | null;
  /** For render jobs: draft or final. */
  kind: "draft" | "final" | null;
  result: unknown;
};

export type ShotView = {
  jobId: string;
  shotId: string;
  position: number;
  status: "queued" | "rendering" | "done" | "cached" | "failed";
  thumb: string | null;
};

export type ShotEventRow = { job_id: string; shot_id: string; position: number; status: string; thumb?: string | null };

const isStatus = (s: string): s is JobStatus => ["queued", "running", "succeeded", "failed", "canceled"].includes(s);
const isStep = (s: string): s is StepType => (STEP_TYPES as readonly string[]).includes(s);
const SHOT_STATUSES = ["queued", "rendering", "done", "cached", "failed"] as const;

/** A row as a view, or null when the page does not show it (voice jobs, stills jobs, unknown shapes). */
export function toJobView(row: JobEventRow): JobView | null {
  if (!isStep(row.type) || !isStatus(row.status)) return null;
  let kind: JobView["kind"] = null;
  if (row.type === "render") {
    const k = (row.payload as { kind?: string } | null | undefined)?.kind;
    if (k !== "draft" && k !== "final") return null; // stills and single shots are not part of the page's story
    kind = k;
  }
  const progress = JobProgressSchema.safeParse(row.progress);
  const error = (row.result as { error?: unknown } | null | undefined)?.error;
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    createdAt: row.created_at,
    progress: progress.success ? progress.data : null,
    error: typeof error === "string" ? error : null,
    kind,
    result: row.result ?? null,
  };
}

/** Replaces or adds a job. A Realtime update that lacks some columns keeps what is already known. */
export function upsertJob(jobs: JobView[], next: JobView): JobView[] {
  const i = jobs.findIndex((j) => j.id === next.id);
  if (i === -1) return [...jobs, next];
  const old = jobs[i]!;
  const merged: JobView = { ...next, kind: next.kind ?? old.kind, progress: next.progress ?? (next.status === "running" ? old.progress : null) };
  return jobs.map((j, k) => (k === i ? merged : j));
}

export function toShotView(row: ShotEventRow): ShotView | null {
  const status = SHOT_STATUSES.find((s) => s === row.status);
  if (!status) return null;
  return { jobId: row.job_id, shotId: row.shot_id, position: row.position, status, thumb: row.thumb ?? null };
}

export function upsertShot(shots: ShotView[], next: ShotView): ShotView[] {
  const i = shots.findIndex((s) => s.jobId === next.jobId && s.shotId === next.shotId);
  if (i === -1) return [...shots, next];
  // A Realtime event can arrive without the (large) thumb column: keep the thumb we have.
  return shots.map((s, k) => (k === i ? { ...next, thumb: next.thumb ?? s.thumb } : s));
}

export type Step = { type: StepType; status: JobStatus | "waiting"; label: string; error: string | null; job: JobView | null };

const WAITING: Record<StepType, string> = {
  plan: "Plan the shots",
  sound: "Music and sound effects",
  render: "Render the draft",
  qa: "Quality check",
  notify: "Tell you",
};
const RUNNING: Record<StepType, string> = {
  plan: "Planning the shots",
  sound: "Mixing the sound",
  render: "Rendering draft",
  qa: "Checking the shots",
  notify: "Telling you",
};
const DONE: Record<StepType, string> = {
  plan: "Shots planned",
  sound: "Sound mixed",
  render: "Draft rendered",
  qa: "Quality checked",
  notify: "You were told",
};

/** The text on a step: "Rendering draft: shot 12 of 28" while it runs. */
export function stepLabel(type: StepType, job: JobView | null): string {
  if (!job) return WAITING[type];
  if (job.status === "queued") return type === "render" || type === "qa" ? `${RUNNING[type]}: waiting for a render worker` : `${WAITING[type]}: queued`;
  if (job.status === "running") return job.progress?.label ?? `${RUNNING[type]}…`;
  if (job.status === "succeeded") return DONE[type];
  if (job.status === "failed") return `${WAITING[type]}: failed`;
  return `${WAITING[type]}: canceled`;
}

/**
 * The five steps of the latest run, in order. A step is the newest job of its type, and only counts if it is newer than
 * the latest plan job: after "plan again", the old sound and render rows are history, not the current run.
 */
export function pipelineSteps(jobs: JobView[]): Step[] {
  const newest = (type: StepType) => jobs.filter((j) => j.type === type).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
  const plan = newest("plan");
  return STEP_TYPES.map((type) => {
    let job: JobView | null = newest(type);
    if (job && plan && type !== "plan" && job.createdAt < plan.createdAt) job = null;
    return { type, status: job?.status ?? "waiting", label: stepLabel(type, job), error: job?.error ?? null, job };
  });
}

/** The latest draft or final render job. */
export function latestRenderJob(jobs: JobView[]): JobView | null {
  return jobs.filter((j) => j.type === "render").sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}

/** The contact sheet: the shots of the latest render job, in order. */
export function contactSheet(jobs: JobView[], shots: ShotView[]): ShotView[] {
  const job = latestRenderJob(jobs);
  if (!job) return [];
  return shots.filter((s) => s.jobId === job.id).sort((a, b) => a.position - b.position);
}

/** What the quality check found, in numbers; null until it has finished. */
export function qaSummary(jobs: JobView[]): { fixed: number; flagged: number } | null {
  const qa = jobs.filter((j) => j.type === "qa" && j.status === "succeeded").sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!qa) return null;
  const parsed = QaJobResultSchema.safeParse(qa.result);
  if (!parsed.success) return null;
  const r: QaJobResult = parsed.data;
  return { fixed: r.fixed.length, flagged: r.remaining.length + Object.values(r.videos).reduce((n, f) => n + (f?.length ?? 0), 0) };
}
