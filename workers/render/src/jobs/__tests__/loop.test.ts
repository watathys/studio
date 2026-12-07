import { describe, expect, it } from "vitest";
import type { JobProgress } from "@lore/shared";
import { PermanentError, runWorker, type JobHandler } from "../loop";
import type { ClaimedJob, JobQueue } from "../queue";

const job = (id: string, over: Partial<ClaimedJob> = {}): ClaimedJob =>
  ({ id, project_id: "p", type: "render", status: "running", attempts: 1, payload: {}, result: null, created_at: "", started_at: "", finished_at: null, locked_by: "w", heartbeat_at: "", progress: null, updated_at: "", ...over }) as ClaimedJob;

class FakeQueue implements JobQueue {
  log: string[] = [];
  beats: (JobProgress | undefined)[] = [];
  alive = true;
  constructor(private jobs: ClaimedJob[]) {}
  async claim() {
    return this.jobs.shift() ?? null;
  }
  async heartbeat(_: string, p?: JobProgress) {
    this.beats.push(p);
    return this.alive;
  }
  async complete(id: string, result: unknown) {
    this.log.push(`complete ${id} ${JSON.stringify(result)}`);
  }
  async fail(id: string, message: string, retry: boolean) {
    this.log.push(`fail ${id} retry=${retry} ${message}`);
  }
  async release(id: string) {
    this.log.push(`release ${id}`);
  }
}

const base = (queue: FakeQueue, handler: JobHandler, shutdown = new AbortController(), over = {}) => ({
  queue, makeHandler: () => handler, types: ["render"], slots: 1, pollMs: 5, idleExitMs: 30, maxAttempts: 3, heartbeatMs: 10, shutdown: shutdown.signal, ...over,
});

describe("runWorker", () => {
  it("runs claimed jobs, records results, and stops when idle", async () => {
    const q = new FakeQueue([job("a"), job("b")]);
    await runWorker(base(q, async (j) => ({ done: j.id })));
    expect(q.log).toEqual(['complete a {"done":"a"}', 'complete b {"done":"b"}']);
  });

  it("fails a job whose handler throws, with a retry while attempts are left", async () => {
    const q = new FakeQueue([job("a", { attempts: 1 }), job("b", { attempts: 3 })]);
    await runWorker(base(q, async () => { throw new Error("boom"); }));
    expect(q.log).toEqual(["fail a retry=true boom", "fail b retry=false boom"]);
  });

  it("never retries a permanent error", async () => {
    const q = new FakeQueue([job("a", { attempts: 1 })]);
    await runWorker(base(q, async () => { throw new PermanentError("bad payload"); }));
    expect(q.log).toEqual(["fail a retry=false bad payload"]);
  });

  it("sends progress and heartbeats while a job runs", async () => {
    const q = new FakeQueue([job("a")]);
    await runWorker(base(q, async (_, ctx) => {
      ctx.progress({ label: "Rendering draft: shot 1 of 28", done: 0, total: 28 });
      await new Promise((r) => setTimeout(r, 60));
      return {};
    }));
    expect(q.beats.length).toBeGreaterThanOrEqual(3);
    expect(q.beats[0]).toEqual({ label: "Rendering draft: shot 1 of 28", done: 0, total: 28 });
  });

  it("stops a job whose lease was taken over, and leaves it alone", async () => {
    const q = new FakeQueue([job("a")]);
    q.alive = false;
    let aborted = false;
    await runWorker(base(q, async (_, ctx) => {
      await new Promise<void>((resolve) => ctx.signal.addEventListener("abort", () => { aborted = true; resolve(); }));
      throw new Error("canceled");
    }));
    expect(aborted).toBe(true);
    expect(q.log).toEqual([]); // not completed, not failed: another worker owns it
  });

  it("hands the running job back when the worker is shut down", async () => {
    const q = new FakeQueue([job("a")]);
    const shutdown = new AbortController();
    const done = runWorker(base(q, async (_, ctx) => {
      setTimeout(() => shutdown.abort(), 10);
      await new Promise<void>((resolve) => ctx.signal.addEventListener("abort", () => resolve()));
      throw new Error("canceled");
    }, shutdown, { idleExitMs: 0 }));
    await done;
    expect(q.log).toEqual(["release a"]);
  });

  it("runs several jobs at once with several slots", async () => {
    const q = new FakeQueue([job("a"), job("b"), job("c")]);
    let running = 0, peak = 0;
    await runWorker(base(q, async () => {
      peak = Math.max(peak, ++running);
      await new Promise((r) => setTimeout(r, 40));
      running--;
      return {};
    }, new AbortController(), { slots: 3 }));
    expect(peak).toBe(3);
    expect(q.log).toHaveLength(3);
  });
});
