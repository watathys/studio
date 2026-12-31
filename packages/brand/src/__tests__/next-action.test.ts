import { describe, expect, it } from "vitest";
import { nextAction, VIDEO_TIMING } from "../engine/next-action";
import { nextPostAction, POST_TIMING, PUBLISHED_PREFIX } from "../engine/next-post";
import type { PostFacts, VideoFacts } from "../engine/store";
import { makeItem, makePost } from "../testing/fixtures";

const NOW = new Date("2026-12-08T02:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;

function facts(over: Partial<Omit<VideoFacts, "item">> & { item?: Partial<VideoFacts["item"]> }): VideoFacts {
  return { project: { status: "ready" }, finalRender: null, finalQa: null, ...over, item: makeItem("b", { project_id: "p", chosen_hook: "A", updated_at: ago(10 * MIN), ...over.item }) };
}

describe("a draft being made", () => {
  const approved = (project: VideoFacts["project"], item: Partial<VideoFacts["item"]> = {}) => nextAction(facts({ item: { status: "approved", ...item }, project }), NOW);

  it("waits while it is made, then moves to Review", () => {
    for (const status of ["voicing", "planning", "rendering", "qa"] as const) expect(approved({ status }).type).toBe("wait");
    expect(approved({ status: "ready" }).type).toBe("draft_ready");
  });
  it("fails when the project failed or is gone", () => {
    expect(approved({ status: "failed" }).type).toBe("draft_failed");
    expect(approved(null).type).toBe("draft_failed");
  });
  it("stops a video that has been going for more than a day", () => {
    expect(approved({ status: "rendering" }, { updated_at: ago(VIDEO_TIMING.draftTotalMs + MIN) })).toMatchObject({ type: "draft_failed", note: expect.stringContaining("more than a day") });
  });
});

describe("a final being made", () => {
  const rendering = (over: Parameters<typeof facts>[0] = {}) => nextAction(facts({ ...over, item: { status: "rendering", final_started_at: ago(10 * MIN), ...over.item } }), NOW);
  const done = { id: "r1", status: "succeeded" } as const;

  it("waits while the render has not appeared, then gives up if it never does", () => {
    expect(rendering().type).toBe("wait");
    expect(rendering({ item: { final_started_at: ago(VIDEO_TIMING.finalStartMs + MIN) } })).toMatchObject({ type: "final_failed", note: expect.stringContaining("never started") });
  });
  it("waits while rendering, and stops after a day", () => {
    expect(rendering({ finalRender: { id: "r1", status: "running" } }).type).toBe("wait");
    expect(rendering({ item: { final_started_at: ago(25 * HOUR) }, finalRender: { id: "r1", status: "queued" } }).type).toBe("final_failed");
  });
  it("fails when the render failed", () => {
    expect(rendering({ finalRender: { id: "r1", status: "failed" } }).type).toBe("final_failed");
  });
  it("waits for the quality check", () => {
    expect(rendering({ finalRender: done, finalQa: { status: "running", flagged: 0 } }).type).toBe("wait");
    expect(rendering({ finalRender: done, project: { status: "qa" } }).type).toBe("wait");
  });
  it("finishes a clean final without a note", () => {
    expect(rendering({ finalRender: done, finalQa: { status: "succeeded", flagged: 0 } })).toEqual({ type: "finished", renderId: "r1", note: null });
  });
  it("finishes a flagged or unchecked final too, and says what the check found", () => {
    expect(rendering({ finalRender: done, finalQa: { status: "succeeded", flagged: 2 } })).toMatchObject({ type: "finished", note: expect.stringContaining("2 things") });
    expect(rendering({ finalRender: done, finalQa: { status: "succeeded", flagged: 1 } })).toMatchObject({ type: "finished", note: expect.stringContaining("1 thing.") });
    expect(rendering({ finalRender: done, finalQa: { status: "failed", flagged: 0 } })).toMatchObject({ type: "finished", note: expect.stringContaining("did not run") });
    expect(rendering({ finalRender: done, finalQa: null })).toMatchObject({ type: "finished", note: expect.stringContaining("did not run") });
  });
});

it("leaves every other video alone", () => {
  for (const status of ["idea", "saved", "skipped", "scripting", "in_review", "draft_ready", "finished", "scheduled", "posted", "failed"] as const) {
    expect(nextAction(facts({ item: { status } }), NOW).type).toBe("wait");
  }
});

describe("a post", () => {
  const next = (post: Partial<PostFacts["post"]>, item: Partial<PostFacts["item"]> = {}) =>
    nextPostAction({ post: makePost("i", { updated_at: ago(HOUR), ...post }), item: makeItem("b", { status: "scheduled", scheduled_for: ago(MIN), ...item }), trial: true }, NOW);

  it("waits for its time, then posts", () => {
    expect(next({}, { scheduled_for: new Date(NOW.getTime() + MIN).toISOString() }).type).toBe("wait");
    expect(next({}).type).toBe("publish");
  });
  it("does nothing when its video is not on the calendar", () => {
    expect(next({}, { status: "finished", scheduled_for: null }).type).toBe("wait");
  });
  it("asks a person when it is more than two days late", () => {
    expect(next({}, { scheduled_for: ago(POST_TIMING.missedAfterMs + MIN) }).type).toBe("attention");
  });
  it("spaces out its tries", () => {
    expect(next({ attempts: 1, updated_at: ago(5 * MIN) }).type).toBe("wait");
    expect(next({ attempts: 1, updated_at: ago(11 * MIN) }).type).toBe("publish");
  });
  it("leaves a running attempt alone, then takes it over once it is stale", () => {
    expect(next({ status: "posting", attempts: 1, updated_at: ago(5 * MIN) }).type).toBe("wait");
    expect(next({ status: "posting", attempts: 1, updated_at: ago(16 * MIN) }).type).toBe("publish");
    expect(next({ status: "posting", attempts: 3, updated_at: ago(16 * MIN) }).type).toBe("fail");
  });
  it("only writes down a post that is already on the platform", () => {
    expect(next({ status: "posting", attempts: 3, publish_token: `${PUBLISHED_PREFIX}M9`, updated_at: ago(MIN) })).toEqual({ type: "finish_recording", externalId: "M9" });
  });
  it("is done once posted, failed or waiting for a person", () => {
    for (const status of ["posted", "failed", "needs_attention"] as const) expect(next({ status }).type).toBe("wait");
  });
});
