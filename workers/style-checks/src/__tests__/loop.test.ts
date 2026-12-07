import { describe, expect, it } from "vitest";
import { runChecker } from "../loop";
import { fakeStore, SUB } from "./helpers";
import type { Outcome } from "../store";

const OUTCOME: Outcome = { status: "in_review", pack_data: null, manifest: null, bundle_path: null, preview_path: null, sample_paths: [], reference_paths: [] };
const noSleep = async () => undefined;

async function drive(opts: { subs?: number; check: Parameters<typeof runChecker>[0]["check"]; attempts?: number; heartbeat?: boolean }) {
  const s = fakeStore();
  for (let i = 0; i < (opts.subs ?? 1); i++) s.queue.push({ ...SUB, id: `sub${i + 1}`, attempts: opts.attempts ?? 1 });
  if (opts.heartbeat === false) s.store.heartbeat = async () => false;
  const stop = new AbortController();
  let polls = 0;
  await runChecker({
    store: s.store,
    check: opts.check,
    pollMs: 1,
    idleExitMs: 0,
    maxAttempts: 2,
    heartbeatMs: 5,
    shutdown: stop.signal,
    sleep: async () => {
      if (++polls > 1) stop.abort(); // the queue is empty: stop after one empty poll
    },
  });
  return s;
}

describe("runChecker", () => {
  it("checks each submission in turn and records the outcome", async () => {
    const seen: string[] = [];
    const s = await drive({ subs: 2, check: async (sub) => (seen.push(sub.id), OUTCOME) });
    expect(seen).toEqual(["sub1", "sub2"]);
    expect(s.finished.map((f) => f.id)).toEqual(["sub1", "sub2"]);
    expect(s.failed).toEqual([]);
  });
  it("puts a submission back in the queue when the checker itself fails, on the first try", async () => {
    const s = await drive({ check: async () => { throw new Error("docker is not running"); } });
    expect(s.failed).toEqual([{ id: "sub1", message: "The checker had a problem: docker is not running", retry: true }]);
    expect(s.finished).toEqual([]);
  });
  it("fails it for good on the last try", async () => {
    const s = await drive({ attempts: 2, check: async () => { throw new Error("boom"); } });
    expect(s.failed[0]).toMatchObject({ retry: false });
  });
  it("drops the result when another checker took the submission over", async () => {
    const s = await drive({
      heartbeat: false,
      check: async () => {
        await new Promise((r) => setTimeout(r, 30));
        return OUTCOME;
      },
    });
    expect(s.finished).toEqual([]);
    expect(s.failed).toEqual([]);
  });
  it("stops after being idle for idleExitMs", async () => {
    const s = fakeStore();
    const stop = new AbortController();
    await runChecker({ store: s.store, check: async () => OUTCOME, pollMs: 1, idleExitMs: 5, maxAttempts: 2, shutdown: stop.signal, sleep: async () => new Promise((r) => setTimeout(r, 4)) });
    expect(s.finished).toEqual([]);
  });
});
