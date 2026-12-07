import type { CheckerStore, Claimed } from "./store";
import type { Outcome } from "./store";

export interface LoopOptions {
  store: CheckerStore;
  /** Checks one submission. Throws on a problem with the checker itself (not with the pack). */
  check: (sub: Claimed) => Promise<Outcome>;
  pollMs: number;
  /** Stop when nothing has run for this long. 0 = never. */
  idleExitMs: number;
  /** Tries before a submission is failed for good (matches claim_style_submission). */
  maxAttempts: number;
  heartbeatMs?: number;
  shutdown: AbortSignal;
  log?: (message: string) => void;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
}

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

/** Claims one submission at a time (a check uses Chrome and a container) and checks it, until shutdown or idle. */
export async function runChecker(opts: LoopOptions): Promise<void> {
  const { store, log } = opts;
  const sleep = opts.sleep ?? sleepFor;
  let lastWork = Date.now();

  while (!opts.shutdown.aborted) {
    let sub: Claimed | null = null;
    try {
      sub = await store.claim();
    } catch (e) {
      log?.(`could not claim: ${message(e)}`);
    }
    if (!sub) {
      if (opts.idleExitMs > 0 && Date.now() - lastWork >= opts.idleExitMs) return;
      await sleep(opts.pollMs, opts.shutdown);
      continue;
    }

    let lost = false;
    const timer = setInterval(() => {
      store.heartbeat(sub!.id).then(
        (alive) => {
          if (!alive) lost = true;
        },
        (e) => log?.(`heartbeat failed: ${message(e)}`),
      );
    }, opts.heartbeatMs ?? 20_000);
    try {
      log?.(`submission ${sub.id} (try ${sub.attempts}) started`);
      const outcome = await opts.check(sub);
      clearInterval(timer);
      if (lost) {
        log?.(`submission ${sub.id} was taken over by another checker; dropping this result`);
      } else {
        await store.finish(sub.id, outcome);
        log?.(`submission ${sub.id} -> ${outcome.status}`);
      }
    } catch (e) {
      clearInterval(timer);
      if (!lost) {
        const retry = sub.attempts < opts.maxAttempts && !opts.shutdown.aborted;
        log?.(`submission ${sub.id} failed${retry ? ", will try again" : ""}: ${message(e)}`);
        await store.fail(sub.id, `The checker had a problem: ${message(e)}`, retry).catch((err) => log?.(`could not record the failure: ${message(err)}`));
      }
    } finally {
      clearInterval(timer);
      lastWork = Date.now();
    }
  }
}
