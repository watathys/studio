import type { JobProgress } from "@lore/shared";
import type { ClaimedJob, JobQueue } from "./queue";
import type { JobContext } from "./types";

/** A job that cannot work however often it is tried (a bad payload): fail it at once. */
export class PermanentError extends Error {
  override name = "PermanentError";
}

export type JobHandler = (job: ClaimedJob, ctx: JobContext) => Promise<unknown>;

export type WorkerOptions = {
  queue: JobQueue;
  /** One handler per slot (each slot owns its own browser). */
  makeHandler: (slot: number) => JobHandler;
  types: string[];
  slots: number;
  pollMs: number;
  /** Stop when nothing has run for this long. 0 = never. */
  idleExitMs: number;
  /** Tries per job before it is failed for good (matches claim_job's max attempts). */
  maxAttempts: number;
  /** How often a running job says it is alive. claim_job takes a job over after 180 s of silence. */
  heartbeatMs?: number;
  /** Aborted on SIGINT/SIGTERM: running jobs are told to stop and handed back to the queue. */
  shutdown: AbortSignal;
  log?: (message: string) => void;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
};

const sleepFor = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const t = setTimeout(done, ms);
    function done() {
      clearTimeout(t);
      signal.removeEventListener("abort", done);
      resolve();
    }
    signal.addEventListener("abort", done, { once: true });
  });

const message = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 1000);

/** Runs `slots` loops that claim jobs and run them, until shutdown or (if asked) until idle for `idleExitMs`. */
export async function runWorker(opts: WorkerOptions): Promise<void> {
  const { queue, log } = opts;
  const heartbeatMs = opts.heartbeatMs ?? 20_000;
  const sleep = opts.sleep ?? sleepFor;
  const stop = new AbortController();
  opts.shutdown.addEventListener("abort", () => stop.abort(), { once: true });
  let busy = 0;
  let lastWork = Date.now();

  async function runOne(job: ClaimedJob, handler: JobHandler): Promise<void> {
    const lease = new AbortController(); // aborted by shutdown or by losing the job
    const onStop = () => lease.abort();
    opts.shutdown.addEventListener("abort", onStop, { once: true });
    let lost = false;
    let latest: JobProgress | undefined;
    let sent: JobProgress | undefined;
    let flushing = false;

    const flush = async () => {
      if (flushing || lost) return;
      flushing = true;
      try {
        const progress = latest !== sent ? latest : undefined;
        const alive = await queue.heartbeat(job.id, progress);
        if (progress) sent = progress;
        if (!alive) {
          lost = true;
          log?.(`job ${job.id} was taken over by another worker`);
          lease.abort();
        }
      } catch (e) {
        log?.(`heartbeat failed: ${message(e)}`); // a hiccup; the next beat tries again
      } finally {
        flushing = false;
      }
    };
    const timer = setInterval(() => void flush(), heartbeatMs);
    let lastFlush = 0;
    const ctx: JobContext = {
      jobId: job.id,
      signal: lease.signal,
      progress(p) {
        latest = p;
        const now = Date.now();
        if (now - lastFlush >= 1000) {
          lastFlush = now;
          void flush();
        }
      },
    };

    try {
      log?.(`job ${job.id} (${job.type}) started, try ${job.attempts}`);
      const result = await handler(job, ctx);
      clearInterval(timer);
      if (lost) return;
      await queue.complete(job.id, result ?? {});
      log?.(`job ${job.id} (${job.type}) done`);
    } catch (e) {
      clearInterval(timer);
      if (lost) return;
      if (opts.shutdown.aborted) {
        await queue.release(job.id).catch(() => undefined);
        log?.(`job ${job.id} handed back: the worker is shutting down`);
        return;
      }
      const retry = !(e instanceof PermanentError) && job.attempts < opts.maxAttempts;
      log?.(`job ${job.id} (${job.type}) failed${retry ? ", will try again" : ""}: ${message(e)}`);
      await queue.fail(job.id, message(e), retry).catch((err) => log?.(`could not record the failure: ${message(err)}`));
    } finally {
      clearInterval(timer);
      opts.shutdown.removeEventListener("abort", onStop);
    }
  }

  async function slotLoop(slot: number): Promise<void> {
    const handler = opts.makeHandler(slot);
    while (!stop.signal.aborted) {
      let job: ClaimedJob | null = null;
      try {
        job = await queue.claim(opts.types);
      } catch (e) {
        log?.(`could not claim a job: ${message(e)}`);
      }
      if (job) {
        busy++;
        try {
          await runOne(job, handler);
        } finally {
          busy--;
          lastWork = Date.now();
        }
        continue;
      }
      if (opts.idleExitMs > 0 && busy === 0 && Date.now() - lastWork >= opts.idleExitMs) {
        log?.(`idle for ${Math.round(opts.idleExitMs / 1000)} s: stopping`);
        stop.abort();
        break;
      }
      await sleep(opts.pollMs, stop.signal);
    }
  }

  await Promise.all(Array.from({ length: opts.slots }, (_, i) => slotLoop(i)));
}
