import { describe, expect, it } from "vitest";
import { nextAction, PUBLISHED_PREFIX, TIMING } from "../engine/next-action";
import type { WorkFacts } from "../engine/store";
import { makeBrand, makeItem } from "../testing/fixtures";

const NOW = new Date("2026-12-08T02:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;

function facts(over: { item?: Partial<WorkFacts["item"]>; brand?: Partial<WorkFacts["brand"]>; project?: WorkFacts["project"]; finalRender?: WorkFacts["finalRender"]; finalQa?: WorkFacts["finalQa"] }): WorkFacts {
  const brand = makeBrand({ name: "B", social_account_id: "acc", ...over.brand });
  return {
    item: makeItem(brand.id, { project_id: "p", chosen_hook: "A", ...over.item }),
    brand,
    project: "project" in over ? (over.project as WorkFacts["project"]) : { status: "ready" },
    finalRender: over.finalRender ?? null,
    finalQa: over.finalQa ?? null,
  };
}

describe("approved", () => {
  it("waits for the draft, then starts the final", () => {
    expect(nextAction(facts({ item: { status: "approved" }, project: { status: "planning" } }), NOW).type).toBe("wait");
    expect(nextAction(facts({ item: { status: "approved" }, project: { status: "ready" } }), NOW).type).toBe("start_final");
  });
  it("fails when the draft failed, and asks for a person when the project is gone", () => {
    expect(nextAction(facts({ item: { status: "approved" }, project: { status: "failed" } }), NOW).type).toBe("fail");
    expect(nextAction(facts({ item: { status: "approved" }, project: null }), NOW).type).toBe("attention");
  });
});

describe("rendering", () => {
  const rendering = (over: Parameters<typeof facts>[0] = {}) =>
    facts({ ...over, item: { status: "rendering", final_started_at: ago(10 * MIN), ...over.item } });
  const done = { id: "r1", status: "succeeded", error: null } as const;

  it("waits while the render has not appeared, then fails if it never does", () => {
    expect(nextAction(rendering(), NOW).type).toBe("wait");
    expect(nextAction(rendering({ item: { final_started_at: ago(TIMING.finalStartMs + MIN) } }), NOW).type).toBe("fail");
  });
  it("waits while rendering, and says a worker is missing after a day", () => {
    expect(nextAction(rendering({ finalRender: { id: "r1", status: "running", error: null } }), NOW).type).toBe("wait");
    expect(nextAction(rendering({ item: { final_started_at: ago(25 * HOUR) }, finalRender: { id: "r1", status: "queued", error: null } }), NOW)).toMatchObject({ type: "attention" });
  });
  it("fails with the render's own error", () => {
    expect(nextAction(rendering({ finalRender: { id: "r1", status: "failed", error: "out of memory" } }), NOW)).toMatchObject({ type: "fail", note: expect.stringContaining("out of memory") });
  });
  it("waits for the quality check", () => {
    expect(nextAction(rendering({ finalRender: done, finalQa: { status: "running", flagged: 0 } }), NOW).type).toBe("wait");
  });
  it("schedules a clean final", () => {
    expect(nextAction(rendering({ finalRender: done, finalQa: { status: "succeeded", flagged: 0 } }), NOW)).toEqual({ type: "finalized", renderId: "r1", hold: false, note: null });
  });
  it("holds a flagged final for a person, unless the brand posts flagged videos", () => {
    const flagged = { status: "succeeded", flagged: 2 } as const;
    expect(nextAction(rendering({ finalRender: done, finalQa: flagged }), NOW)).toMatchObject({ type: "finalized", hold: true, note: expect.stringContaining("2 things") });
    expect(nextAction(rendering({ brand: { hold_flagged: false }, finalRender: done, finalQa: flagged }), NOW)).toMatchObject({ hold: false });
  });
  it("treats a check that did not run as unknown: held by default", () => {
    expect(nextAction(rendering({ finalRender: done, finalQa: { status: "failed", flagged: 0 } }), NOW)).toMatchObject({ type: "finalized", hold: true });
    expect(nextAction(rendering({ finalRender: done, project: { status: "qa" } }), NOW).type).toBe("wait");
  });
});

describe("scheduled", () => {
  const scheduled = (over: Parameters<typeof facts>[0] = {}) =>
    facts({ ...over, item: { status: "scheduled", final_render_id: "r1", scheduled_for: ago(MIN), ...over.item } });

  it("posts when due, auto-post is on, an account is connected", () => {
    expect(nextAction(scheduled(), NOW).type).toBe("publish");
  });
  it("waits before the time, with auto-post off, or with no account", () => {
    expect(nextAction(scheduled({ item: { scheduled_for: new Date(NOW.getTime() + MIN).toISOString() } }), NOW).type).toBe("wait");
    expect(nextAction(scheduled({ brand: { auto_post: false } }), NOW).type).toBe("wait");
    expect(nextAction(scheduled({ brand: { social_account_id: null } }), NOW).type).toBe("wait");
  });
  it("does not post something that is days late on its own", () => {
    expect(nextAction(scheduled({ item: { scheduled_for: ago(TIMING.missedAfterMs + MIN) } }), NOW).type).toBe("attention");
  });
  it("spaces retries out", () => {
    expect(nextAction(scheduled({ item: { attempts: 1, updated_at: ago(2 * MIN) } }), NOW).type).toBe("wait");
    expect(nextAction(scheduled({ item: { attempts: 1, updated_at: ago(TIMING.retryDelayMs + MIN) } }), NOW).type).toBe("publish");
  });
});

describe("posting", () => {
  const posting = (over: Partial<WorkFacts["item"]>) => facts({ item: { status: "posting", final_render_id: "r1", ...over } });
  it("leaves a fresh claim alone, takes over a dead one", () => {
    expect(nextAction(posting({ attempts: 1, updated_at: ago(MIN) }), NOW).type).toBe("wait");
    expect(nextAction(posting({ attempts: 1, updated_at: ago(TIMING.stalePostingMs + MIN) }), NOW).type).toBe("publish");
  });
  it("gives up after the last attempt", () => {
    expect(nextAction(posting({ attempts: 3, updated_at: ago(HOUR) }), NOW).type).toBe("fail");
  });
  it("never posts again once the platform has the post: it only writes it down", () => {
    expect(nextAction(posting({ attempts: 1, updated_at: ago(MIN), publish_token: `${PUBLISHED_PREFIX}M99` }), NOW)).toEqual({ type: "finish_recording", externalId: "M99" });
  });
});

describe("everything else", () => {
  it.each(["idea", "skipped", "in_review", "needs_attention", "posted", "failed"] as const)("leaves %s alone", (status) => {
    expect(nextAction(facts({ item: { status } }), NOW).type).toBe("wait");
  });
});
