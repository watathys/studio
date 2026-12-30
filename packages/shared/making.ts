// How far a brand's video is while it is being made, from the video's stage and its `jobs` rows.
// Pure: the page feeds it the rows it loaded and every Realtime event.
import { pipelineSteps, toJobView, type JobEventRow, type JobView } from "./render-view";
import { JobProgressSchema } from "./schemas/render";

export type Making = {
  /** The steps this video goes through this time, in order. */
  steps: readonly string[];
  /** How many of them are finished. */
  done: number;
  label: string;
  failed: boolean;
};

const FIRST_STEPS = ["Voice", "Pictures", "Sound", "Video"] as const;
const CHANGE_STEPS = ["Your notes", "Sound", "Video"] as const;
/** A film is built in one go, picture and sound together, and then looked at by someone who did not make it. */
const FILM_STEPS = ["Voice", "Animation", "Last check"] as const;
const FILM_CHANGE_STEPS = ["Your notes", "Last check"] as const;
const FINAL_STEPS = ["Final video", "Last check"] as const;

const newestFirst = (a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at);
const newestOf = (rows: readonly JobEventRow[], type: string) => rows.filter((r) => r.type === type).sort(newestFirst)[0];
const filmWork = (row: JobEventRow | undefined): string | undefined => (row?.payload as { film?: { do?: string } } | null | undefined)?.film?.do;
const stopped = (status: string | undefined) => status === "failed" || status === "canceled";

/** Adds or replaces a row. A Realtime update can lack large columns that did not change: keep what is known. */
export function upsertRow(rows: readonly JobEventRow[], next: JobEventRow): JobEventRow[] {
  const old = rows.find((r) => r.id === next.id);
  if (!old) return [...rows, next];
  const merged = { ...old, ...next, payload: next.payload ?? old.payload };
  return rows.map((r) => (r.id === next.id ? merged : r));
}

type Video = { status: "approved" | "rendering"; revision_rounds: number; purpose?: string | null };

/** Where the video is now. Every time it is sent back with notes, its steps start over. */
export function makingOf(video: Video, rows: readonly JobEventRow[]): Making {
  if (video.status === "rendering") return finalOf(rows);
  if (video.revision_rounds > 0) return changesOf(rows);
  return video.purpose === "spec_ad" || drawnFromList(rows) ? firstOf(rows) : filmOf(rows);
}

/** Whether the newest run draws a saved shot list, the way videos were made before films. */
function drawnFromList(rows: readonly JobEventRow[]): boolean {
  const run = [newestOf(rows, "render"), newestOf(rows, "sound")].flatMap((r) => r ?? []).sort(newestFirst)[0];
  return run !== undefined && !filmWork(run);
}

const state =
  (steps: readonly string[]) =>
  (done: number, label: string, failed = false): Making => ({ steps, done, label, failed });

const views = (rows: readonly JobEventRow[]): JobView[] => rows.flatMap((r) => toJobView(r) ?? []);

function firstOf(rows: readonly JobEventRow[]): Making {
  const at = state(FIRST_STEPS);
  const voice = newestOf(rows, "voice");
  if (stopped(voice?.status)) return at(0, "The voice could not be made", true);
  if (voice && voice.status !== "succeeded") return at(0, "Recording the voice…");

  const plan = pipelineSteps(views(rows)).find((s) => s.type === "plan")!;
  if (!voice && plan.status === "waiting") return at(0, "Recording the voice…");
  if (stopped(plan.status)) return at(1, "The pictures could not be planned", true);
  if (plan.status !== "succeeded") return at(1, "Planning the pictures…");
  return drawing(rows, 2, at);
}

function filmOf(rows: readonly JobEventRow[]): Making {
  const at = state(FILM_STEPS);
  const voice = newestOf(rows, "voice");
  if (stopped(voice?.status)) return at(0, "The voice could not be made", true);
  if (voice ? voice.status !== "succeeded" : !newestOf(rows, "plan") && !newestOf(rows, "render")) return at(0, "Recording the voice…");
  // A render from before this voice belongs to an earlier try.
  return building(rows.filter((r) => !voice || r.created_at >= voice.created_at), 1, at);
}

/** The film builder at work: it says itself what it is doing, and whether that is making or checking. */
function building(rows: readonly JobEventRow[], step: number, at: ReturnType<typeof state>): Making {
  const render = newestOf(rows.filter((r) => filmWork(r) === "build" || filmWork(r) === "revise"), "render");
  const progress = JobProgressSchema.safeParse(render?.progress).data;
  if (!render) return at(step, "Getting ready to animate…");
  if (stopped(render.status)) return at(step, "The animation could not be finished", true);
  if (render.status === "queued") return at(step, "Waiting for a free render worker…");
  if (render.status === "running") return at(step + (progress?.done ? 1 : 0), progress?.label ?? "Animating…");
  return at(step + 1, "Done. It is on its way to Review.");
}

function changesOf(rows: readonly JobEventRow[]): Making {
  const revise = newestOf(rows, "revise");
  const since = rows.filter((r) => revise && r.created_at >= revise.created_at);
  if (since.some((r) => filmWork(r))) return building(since, 0, state(FILM_CHANGE_STEPS));
  const at = state(CHANGE_STEPS);
  if (stopped(revise?.status)) return at(0, "Your notes could not be worked in", true);
  if (revise?.status !== "succeeded") return at(0, JobProgressSchema.safeParse(revise?.progress).data?.label ?? "Working in your notes…");
  // What ran before the notes belongs to the version they were written on.
  return drawing(rows.filter((r) => r.created_at >= revise.created_at), 1, at);
}

/** Sound, then drawing, then a check of the drawing: the same after a first plan and after changes. */
function drawing(rows: readonly JobEventRow[], done: number, at: ReturnType<typeof state>): Making {
  const steps = pipelineSteps(views(rows).filter((v) => v.kind !== "final"));
  const step = (type: "sound" | "render" | "qa") => steps.find((s) => s.type === type)!;
  const [sound, render, qa] = [step("sound"), step("render"), step("qa")];

  if (stopped(sound.status)) return at(done, "The sound could not be made", true);
  // The sound step can be skipped without a row; a render row means it is behind us.
  if (sound.status !== "succeeded" && render.status === "waiting") return at(done, "Adding music and sound effects…");
  if (stopped(render.status)) return at(done + 1, "The video could not be drawn", true);
  if (render.status !== "succeeded") return at(done + 1, render.status === "waiting" ? "Drawing the video…" : render.label);
  return at(done + 1, qa.status === "succeeded" ? "Done. It is on its way to Review." : "Checking the video…");
}

function finalOf(rows: readonly JobEventRow[]): Making {
  const at = state(FINAL_STEPS);
  const newest = views(rows)
    .filter((v) => v.type === "render" && v.kind === "final")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!newest) return at(0, "Starting the final video…");
  if (stopped(newest.status)) return at(0, "The final video could not be made", true);
  if (newest.status === "queued") return at(0, "Waiting for a free render worker…");
  if (newest.status === "running") return at(0, newest.progress?.label ?? "Making the final video…");
  return at(1, "Checking the final video…");
}
