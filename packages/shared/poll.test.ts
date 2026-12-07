import { describe, expect, it } from "vitest";
import { pollUntil } from "./poll";

/** A fake clock: sleeping moves time forward. */
function clock() {
  let t = 0;
  return { now: () => t, sleep: async (ms: number) => void (t += ms) };
}

describe("pollUntil", () => {
  it("returns the first value, without sleeping first", async () => {
    const c = clock();
    expect(await pollUntil(async () => "ready", { intervalMs: 1000, timeoutMs: 5000, ...c })).toEqual({ done: true, value: "ready" });
    expect(c.now()).toBe(0);
  });

  it("checks again after each interval until there is a value", async () => {
    const c = clock();
    let calls = 0;
    const result = await pollUntil(async () => (++calls === 4 ? calls : undefined), { intervalMs: 1000, timeoutMs: 10_000, ...c });
    expect(result).toEqual({ done: true, value: 4 });
    expect(c.now()).toBe(3000);
  });

  it("gives up at the timeout", async () => {
    const c = clock();
    let calls = 0;
    const result = await pollUntil(async () => void calls++, { intervalMs: 1000, timeoutMs: 3500, ...c });
    expect(result).toEqual({ done: false });
    expect(calls).toBe(4); // at 0, 1000, 2000, 3000: a fifth check would land after 3500
  });

  it("does not hide errors from the check", async () => {
    await expect(pollUntil(async () => Promise.reject(new Error("db down")), { intervalMs: 10, timeoutMs: 100 })).rejects.toThrow("db down");
  });
});
