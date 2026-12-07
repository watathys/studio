import { describe, expect, it } from "vitest";
import { contactSheet, latestRenderJob, pipelineSteps, qaSummary, stepLabel, toJobView, toShotView, upsertJob, upsertShot, type JobEventRow } from "./render-view";

const row = (over: Partial<JobEventRow>): JobEventRow => ({ id: "j", type: "render", status: "running", created_at: "2026-12-03T10:00:00Z", payload: { kind: "draft" }, ...over });

describe("toJobView", () => {
  it("shows plan, sound, draft and final renders, qa and notify", () => {
    for (const type of ["plan", "sound", "qa", "notify"]) expect(toJobView(row({ type, payload: {} }))?.type).toBe(type);
    expect(toJobView(row({ payload: { kind: "draft" } }))?.kind).toBe("draft");
    expect(toJobView(row({ payload: { kind: "final" } }))?.kind).toBe("final");
  });

  it("hides what the page does not tell: voice, stills and single shots, unknown statuses", () => {
    expect(toJobView(row({ type: "voice" }))).toBeNull();
    expect(toJobView(row({ payload: { kind: "stills" } }))).toBeNull();
    expect(toJobView(row({ payload: { kind: "shot" } }))).toBeNull();
    expect(toJobView(row({ status: "weird" }))).toBeNull();
  });

  it("reads progress and the error text", () => {
    const v = toJobView(row({ progress: { label: "Rendering draft: shot 12 of 28", done: 11, total: 28 }, status: "failed", result: { error: "boom" } }))!;
    expect(v.progress).toEqual({ label: "Rendering draft: shot 12 of 28", done: 11, total: 28 });
    expect(v.error).toBe("boom");
    expect(toJobView(row({ progress: { nope: 1 } }))!.progress).toBeNull();
  });
});

describe("upsertJob", () => {
  it("keeps the render kind and the progress when an update lacks them, until the job is done", () => {
    const a = toJobView(row({ progress: { label: "Rendering draft: shot 3 of 28", done: 2, total: 28 } }))!;
    const update = toJobView({ id: "j", type: "render", status: "running", created_at: a.createdAt, payload: { kind: "draft" } })!;
    expect(upsertJob([a], update)[0]!.progress?.done).toBe(2);
    const done = toJobView({ id: "j", type: "render", status: "succeeded", created_at: a.createdAt, payload: { kind: "draft" } })!;
    expect(upsertJob([a], done)[0]!.progress).toBeNull();
  });
});

describe("stepLabel", () => {
  it("says 'Rendering draft: shot 12 of 28' while the draft renders", () => {
    const job = toJobView(row({ progress: { label: "Rendering draft: shot 12 of 28", done: 11, total: 28 } }))!;
    expect(stepLabel("render", job)).toBe("Rendering draft: shot 12 of 28");
  });
  it("says when it waits for a worker, and when it failed", () => {
    expect(stepLabel("render", toJobView(row({ status: "queued" }))!)).toBe("Rendering draft: waiting for a render worker");
    expect(stepLabel("render", toJobView(row({ status: "failed" }))!)).toBe("Render the draft: failed");
    expect(stepLabel("sound", null)).toBe("Music and sound effects");
  });
});

describe("pipelineSteps", () => {
  it("has the five steps in order, waiting ones included", () => {
    const steps = pipelineSteps([toJobView(row({ id: "p", type: "plan", status: "succeeded", payload: {} }))!]);
    expect(steps.map((s) => [s.type, s.status])).toEqual([["plan", "succeeded"], ["sound", "waiting"], ["render", "waiting"], ["qa", "waiting"], ["notify", "waiting"]]);
  });

  it("ignores steps from before the latest plan: they belong to the old run", () => {
    const old = toJobView(row({ id: "r1", created_at: "2026-12-03T09:00:00Z", status: "succeeded" }))!;
    const plan = toJobView(row({ id: "p2", type: "plan", status: "running", created_at: "2026-12-03T10:00:00Z", payload: {} }))!;
    expect(pipelineSteps([old, plan]).find((s) => s.type === "render")!.status).toBe("waiting");
  });

  it("uses the newest job of a type", () => {
    const a = toJobView(row({ id: "a", created_at: "2026-12-03T10:00:00Z", status: "failed" }))!;
    const b = toJobView(row({ id: "b", created_at: "2026-12-03T11:00:00Z", status: "running" }))!;
    expect(pipelineSteps([a, b]).find((s) => s.type === "render")!.job!.id).toBe("b");
    expect(latestRenderJob([a, b])!.id).toBe("b");
  });
});

describe("contact sheet", () => {
  it("fills in as shots arrive, ordered, for the latest render job only", () => {
    const job = toJobView(row({ id: "new", created_at: "2026-12-03T11:00:00Z" }))!;
    const oldJob = toJobView(row({ id: "old", created_at: "2026-12-03T09:00:00Z", status: "succeeded" }))!;
    let shots = [toShotView({ job_id: "old", shot_id: "x", position: 0, status: "done", thumb: "data:old" })!];
    shots = upsertShot(shots, toShotView({ job_id: "new", shot_id: "b", position: 1, status: "queued" })!);
    shots = upsertShot(shots, toShotView({ job_id: "new", shot_id: "a", position: 0, status: "rendering" })!);
    expect(contactSheet([oldJob, job], shots).map((s) => [s.shotId, s.status])).toEqual([["a", "rendering"], ["b", "queued"]]);
    shots = upsertShot(shots, toShotView({ job_id: "new", shot_id: "a", position: 0, status: "done", thumb: "data:a" })!);
    shots = upsertShot(shots, toShotView({ job_id: "new", shot_id: "a", position: 0, status: "done" })!); // an event without the thumb
    expect(contactSheet([job], shots)[0]).toMatchObject({ status: "done", thumb: "data:a" });
  });

  it("ignores a shot with an unknown status", () => {
    expect(toShotView({ job_id: "j", shot_id: "a", position: 0, status: "?" })).toBeNull();
  });
});

describe("qaSummary", () => {
  it("counts fixed and still-flagged shots and video problems", () => {
    const qa = toJobView(row({ type: "qa", status: "succeeded", payload: {}, result: { remaining: [{ shot_id: "b3", flags: [{ check: "frozen", message: "m" }] }], fixed: ["b1", "b2"], videos: { A: [{ check: "loudness", message: "m" }] } } }))!;
    expect(qaSummary([qa])).toEqual({ fixed: 2, flagged: 2 });
    expect(qaSummary([])).toBeNull();
  });
});
