import fs from "node:fs/promises";
import type { ClipDriver, ClipJob } from "./driver";
import { Watchdog, type Clock } from "./watchdog";

/** Remotion's per-frame limit: a frame that waits longer than this on a `delayRender` fails (reference engine: 120 s). */
export const FRAME_TIMEOUT_MS = 120_000;
/** No new rendered frame for this long = frozen (6 minutes, as in the old engine worker; a frame's own limit is 2). */
export const STALL_MS = 360_000;
export const MAX_ATTEMPTS = 3;

export class RenderStalledError extends Error {
  constructor(readonly stallMs: number) {
    super(`render frozen: no frame rendered for ${Math.round(stallMs / 1000)} s`);
    this.name = "RenderStalledError";
  }
}

export type RenderClipOptions = {
  stallMs?: number;
  maxAttempts?: number;
  /** Aborts everything (the worker is shutting down, or the job lost its lease). */
  signal?: AbortSignal;
  clock?: Clock;
  onAttempt?: (attempt: number, error: unknown) => void;
};

/**
 * Draws one clip with a watchdog and retries. A frozen render (no frame rendered for `stallMs`) is aborted,
 * the browser is thrown away and the clip is tried again from scratch, up to `maxAttempts` times; so is any
 * other failure (a frame that hit the 120 s limit, a crashed tab). Returns the number of attempts used.
 */
export async function renderClip(driver: ClipDriver, job: ClipJob, opts: RenderClipOptions = {}): Promise<number> {
  const stallMs = opts.stallMs ?? STALL_MS;
  const maxAttempts = opts.maxAttempts ?? MAX_ATTEMPTS;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (opts.signal?.aborted) throw new Error("render canceled");
    const abort = new AbortController();
    const onOuterAbort = () => abort.abort();
    opts.signal?.addEventListener("abort", onOuterAbort, { once: true });
    let stalled = false;
    const dog = new Watchdog(
      {
        stallMs,
        onStall: () => {
          stalled = true;
          abort.abort();
        },
      },
      opts.clock,
    );

    try {
      await fs.rm(job.out, { force: true });
      dog.start();
      await driver.render(job, { onRendered: (n) => dog.rendered(n), signal: abort.signal });
      if (stalled) throw new RenderStalledError(stallMs);
      return attempt;
    } catch (error) {
      lastError = stalled ? new RenderStalledError(stallMs) : error;
      opts.onAttempt?.(attempt, lastError);
      await fs.rm(job.out, { force: true });
      if (opts.signal?.aborted) throw new Error("render canceled");
      // A frozen or crashed render leaves a bad browser behind: start the next try clean.
      await driver.reset().catch(() => undefined);
    } finally {
      dog.stop();
      opts.signal?.removeEventListener("abort", onOuterAbort);
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
