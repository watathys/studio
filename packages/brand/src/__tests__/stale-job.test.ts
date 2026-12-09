import { describe, expect, it } from "vitest";
import { STALE_QUEUED_MIN, STALE_RUNNING_MIN, staleJobError } from "../index";

const NOW = new Date("2026-12-09T12:00:00Z");
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000).toISOString();

describe("staleJobError", () => {
  it("leaves a job that was just queued alone", () => {
    expect(staleJobError({ status: "queued", created_at: minutesAgo(1), started_at: null }, NOW)).toBeNull();
  });

  it("calls a job nobody picked up a job that never started", () => {
    const error = staleJobError({ status: "queued", created_at: minutesAgo(STALE_QUEUED_MIN + 1), started_at: null }, NOW);
    expect(error).toMatch(/never started/i);
  });

  it("leaves a job that is still running within its time alone", () => {
    expect(staleJobError({ status: "running", created_at: minutesAgo(60), started_at: minutesAgo(STALE_RUNNING_MIN - 1) }, NOW)).toBeNull();
  });

  it("calls a job running too long lost", () => {
    const error = staleJobError({ status: "running", created_at: minutesAgo(90), started_at: minutesAgo(STALE_RUNNING_MIN + 1) }, NOW);
    expect(error).toMatch(/too long/i);
  });

  it("never calls a finished job stale", () => {
    expect(staleJobError({ status: "succeeded", created_at: minutesAgo(600), started_at: minutesAgo(600) }, NOW)).toBeNull();
    expect(staleJobError({ status: "failed", created_at: minutesAgo(600), started_at: null }, NOW)).toBeNull();
  });
});
