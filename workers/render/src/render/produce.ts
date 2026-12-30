import path from "node:path";
import { resolutionSize, type JobProgress } from "@lore/shared";
import type { JobContext } from "../jobs/types";
import { renderClip } from "./clip";
import type { ClipDriver } from "./driver";
import { thumbOf, probeVideo } from "./media";
import type { ClipLibrary } from "./library";
import { footagePaths } from "./footage";
import { clipJobFor, type Session, type Unit } from "./session";
import type { RenderStore } from "./store";

export type RenderDeps = {
  store: RenderStore;
  library: ClipLibrary;
  driver: ClipDriver;
  /** A scratch folder for this job. */
  workDir: string;
  ctx: JobContext;
  /** Whose `render_shots` rows to update. Default: this job (the QA job updates the render job's rows). */
  shotsJobId?: string;
  log?: (message: string) => void;
  /** Passed to every watchdog; tests shorten it. */
  stallMs?: number;
};

export const rowsOf = (deps: RenderDeps) => deps.shotsJobId ?? deps.ctx.jobId;

export type ProduceResult = { rendered: number; cached: number };

const MAX_ROUNDS = 2;

/** Draws one clip, checks it has the right size and frame count, and caches it. Returns the number of tries used. */
async function drawClip(session: Session, unit: Unit, deps: RenderDeps, footageUrls: Record<string, string>): Promise<number> {
  const tmp = path.join(deps.workDir, `${unit.key}.mp4`);
  const size = resolutionSize(session.resolution);
  let tries = 0;
  let lastError: unknown;
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    try {
      tries += await renderClip(deps.driver, clipJobFor(session, unit, tmp, footageUrls), {
        signal: deps.ctx.signal,
        ...(deps.stallMs ? { stallMs: deps.stallMs } : {}),
        onAttempt: (attempt, error) => {
          deps.log?.(`shot ${unit.shotId}: try ${attempt} failed: ${error instanceof Error ? error.message : String(error)}`);
          void deps.store.updateShot(rowsOf(deps), unit.shotId, { attempts: tries + attempt }).catch(() => undefined);
        },
      });
      const info = await probeVideo(tmp);
      if (info.frames !== unit.frames) throw new Error(`the clip has ${info.frames} frames, expected ${unit.frames}`);
      if (info.width !== size.width || info.height !== size.height) throw new Error(`the clip is ${info.width}x${info.height}, expected ${size.width}x${size.height}`);
      const thumb = await thumbOf(tmp, info.frames).catch(() => null);
      await deps.library.put(unit.key, tmp, { frames: info.frames, thumb });
      return tries;
    } catch (error) {
      lastError = error;
      if (deps.ctx.signal.aborted) throw error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/**
 * Makes sure every unit has a clip in the cache: cached ones are used as they are, the rest are drawn one after the
 * other (Chrome already uses every core for the frames of one clip). Each shot's `render_shots` row and the job's
 * progress are updated as it goes, which is what the page shows. `done` starts at `already`, so a re-run after QA
 * can carry on a count.
 */
export async function produceClips(
  session: Session,
  units: Unit[],
  deps: RenderDeps,
  opts: { label: (done: number, total: number) => string; total?: number; already?: number },
): Promise<ProduceResult> {
  const total = opts.total ?? units.length;
  let done = opts.already ?? 0;
  const result: ProduceResult = { rendered: 0, cached: 0 };
  const report = () => deps.ctx.progress({ label: opts.label(done, total), done, total } satisfies JobProgress);
  report();
  const footageUrls = await deps.store.signFootage(footagePaths(session.list));

  for (const unit of units) {
    if (deps.ctx.signal.aborted) throw new Error("render canceled");
    const hit = await deps.library.lookup(unit.key);
    if (hit) {
      await deps.store.updateShot(rowsOf(deps), unit.shotId, { status: "cached", thumb: hit.thumb, error: null });
      result.cached++;
    } else {
      await deps.store.updateShot(rowsOf(deps), unit.shotId, { status: "rendering", error: null });
      try {
        const tries = await drawClip(session, unit, deps, footageUrls);
        const info = await deps.library.lookup(unit.key);
        await deps.store.updateShot(rowsOf(deps), unit.shotId, { status: "done", thumb: info?.thumb ?? null, attempts: tries });
        result.rendered++;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await deps.store.updateShot(rowsOf(deps), unit.shotId, { status: "failed", error: message.slice(0, 500) }).catch(() => undefined);
        throw new Error(`shot ${unit.shotId} could not be rendered: ${message}`);
      }
    }
    done++;
    report();
  }
  return result;
}
