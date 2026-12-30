import { describe, expect, it } from "vitest";
import { atonomCall, AtonomError, runSpecialist } from "../clients/atonom";

const KEY = "test-key-123";

function answering(...answers: { status?: number; body: unknown }[]) {
  const requests: { url: string; init: RequestInit }[] = [];
  const fetchImpl = (async (url: string | URL, init: RequestInit = {}) => {
    requests.push({ url: String(url), init });
    const a = answers[requests.length - 1] ?? answers.at(-1)!;
    return Response.json(a.body, { status: a.status ?? 200 });
  }) as typeof fetch;
  return { fetchImpl, requests };
}
const started = { status: 201, body: { jobs: [{ id: "JOB-1" }] } };
const run = (fetchImpl: typeof fetch, over = {}) =>
  runSpecialist({ specialistId: "A4IAO-VCZA", name: "test", payload: "hi" }, { apiKey: KEY, fetchImpl, pollMs: 0, ...over });

describe("runSpecialist", () => {
  it("starts the job, waits for it and returns what the employee wrote", async () => {
    const { fetchImpl, requests } = answering(
      started,
      { body: { status: "running", result: null } },
      { body: { status: "complete", result: JSON.stringify({ result: "the script" }) } },
    );
    expect(await run(fetchImpl)).toBe("the script");
    expect(requests.map((r) => r.url)).toEqual([
      "https://api.atonom.ai/beta/agent-teams/specialists/A4IAO-VCZA:run",
      "https://api.atonom.ai/beta/agent-teams/specialists/A4IAO-VCZA/jobs/JOB-1",
      "https://api.atonom.ai/beta/agent-teams/specialists/A4IAO-VCZA/jobs/JOB-1",
    ]);
    expect(JSON.parse(String(requests[0]?.init.body))).toEqual({ name: "test", sandbox: true, iterations: 1, payload: "hi" });
  });

  it("returns a result that is not wrapped", async () => {
    const { fetchImpl } = answering(started, { body: { status: "complete", result: "plain" } });
    expect(await run(fetchImpl)).toBe("plain");
  });

  it("says why a job failed", async () => {
    const { fetchImpl } = answering(started, { body: { status: "failed", result: null, error: "ran out of steps" } });
    await expect(run(fetchImpl)).rejects.toThrow(/failed.*ran out of steps/);
  });

  it("keeps waiting for a paid job through a short outage, but not a long one", async () => {
    const down = { status: 502, body: {} };
    const short = answering(started, down, down, { body: { status: "complete", result: "plain" } });
    expect(await run(short.fetchImpl)).toBe("plain");
    const long = answering(started, down);
    await expect(run(long.fetchImpl)).rejects.toThrow(/502/);
    const refused = answering(started, { status: 401, body: {} });
    await expect(run(refused.fetchImpl)).rejects.toThrow(/401/);
    expect(refused.requests).toHaveLength(2);
  });

  it("looks once more when time is up: the computer may have slept while the job was finished", async () => {
    const { fetchImpl } = answering(started, { body: { status: "complete", result: "plain" } });
    expect(await run(fetchImpl, { timeoutMs: 0 })).toBe("plain");
  });

  it("stops waiting", async () => {
    const { fetchImpl } = answering(started, { body: { status: "running", result: null } });
    await expect(run(fetchImpl, { timeoutMs: 5 })).rejects.toThrow(/still running/);
  });

  it("never puts the key in an error", async () => {
    const { fetchImpl } = answering({ status: 401, body: { detail: `bad key ${KEY}` } });
    const error = await run(fetchImpl).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AtonomError);
    expect(String(error)).toMatch(/401/);
    expect(String(error)).not.toContain(KEY);
  });

  it("refuses an id that would change the address", async () => {
    const { fetchImpl, requests } = answering(started);
    await expect(runSpecialist({ specialistId: "../x", name: "t", payload: "p" }, { apiKey: KEY, fetchImpl })).rejects.toThrow(AtonomError);
    expect(requests).toHaveLength(0);
  });
});

describe("when Atonom says there are too many requests", () => {
  const answers = (...statuses: number[]) => {
    let calls = 0;
    const fetchImpl = (async () => {
      const status = statuses[Math.min(calls++, statuses.length - 1)]!;
      return new Response(status === 200 ? "{}" : "", { status });
    }) as typeof fetch;
    return { fetchImpl, count: () => calls };
  };

  it("waits and asks again, because nothing was started", async () => {
    const { fetchImpl, count } = answers(429, 429, 200);
    await expect(atonomCall("/x", { method: "POST" }, { apiKey: "k", fetchImpl, busyWaitMs: 0 })).resolves.toEqual({});
    expect(count()).toBe(3);
  });

  it("gives up in the end", async () => {
    const { fetchImpl, count } = answers(429);
    await expect(atonomCall("/x", { method: "POST" }, { apiKey: "k", fetchImpl, busyWaitMs: 0 })).rejects.toMatchObject({ status: 429 });
    expect(count()).toBe(6);
  });

  it("never sends anything twice after another error: that job may be running", async () => {
    const { fetchImpl, count } = answers(500);
    await expect(atonomCall("/x", { method: "POST" }, { apiKey: "k", fetchImpl, busyWaitMs: 0 })).rejects.toMatchObject({ status: 500 });
    expect(count()).toBe(1);
  });
});
