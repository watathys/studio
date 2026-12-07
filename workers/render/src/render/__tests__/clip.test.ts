import fs from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { renderClip, RenderStalledError } from "../clip";
import type { ClipDriver, ClipJob } from "../driver";
import { tmpDir } from "./fakes";

const job = async (): Promise<ClipJob> => ({
  list: {} as never, hook: "A", from: 0, to: 29, resolution: "540x960", out: path.join(await tmpDir(), "clip.mp4"), quality: { crf: 20, preset: "veryfast" },
});

/** A driver whose n-th call does whatever `script[n]` says. */
function scripted(script: ("ok" | "freeze" | "fail" | "progress-then-freeze")[]): ClipDriver & { calls: number; resets: number } {
  const d = {
    calls: 0,
    resets: 0,
    async render(j: ClipJob, hooks: { onRendered(n: number): void; signal: AbortSignal }) {
      const step = script[d.calls++] ?? "ok";
      if (step === "ok") {
        hooks.onRendered(30);
        await fs.writeFile(j.out, "clip");
        return;
      }
      if (step === "fail") throw new Error("Chrome crashed");
      if (step === "progress-then-freeze") hooks.onRendered(12);
      await new Promise<void>((_, reject) => hooks.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true }));
    },
    async reset() {
      d.resets++;
    },
    async close() {},
  };
  return d;
}

describe("renderClip", () => {
  it("returns after one try when the render works", async () => {
    const d = scripted(["ok"]);
    const j = await job();
    expect(await renderClip(d, j, { stallMs: 200 })).toBe(1);
    expect(await fs.readFile(j.out, "utf8")).toBe("clip");
    expect(d.resets).toBe(0);
  });

  it("retries a frozen render: aborts it, resets the browser, and tries again", async () => {
    const d = scripted(["freeze", "ok"]);
    const seen: unknown[] = [];
    const tries = await renderClip(d, await job(), { stallMs: 60, onAttempt: (_, e) => seen.push(e) });
    expect(tries).toBe(2);
    expect(d.resets).toBe(1);
    expect(seen[0]).toBeInstanceOf(RenderStalledError);
  });

  it("treats a freeze after some progress as a freeze too, because the count stops rising", async () => {
    const d = scripted(["progress-then-freeze", "ok"]);
    expect(await renderClip(d, await job(), { stallMs: 60 })).toBe(2);
  });

  it("retries other failures (a crashed tab, a frame past its 120 s limit)", async () => {
    const d = scripted(["fail", "fail", "ok"]);
    expect(await renderClip(d, await job(), { stallMs: 200 })).toBe(3);
    expect(d.resets).toBe(2);
  });

  it("gives up after the last attempt with the last error, and leaves no partial file", async () => {
    const d = scripted(["fail", "fail", "fail"]);
    const j = await job();
    await expect(renderClip(d, j, { stallMs: 200 })).rejects.toThrow("Chrome crashed");
    await expect(fs.stat(j.out)).rejects.toThrow();
  });

  it("stops at once when the worker shuts down", async () => {
    const d = scripted(["freeze", "ok"]);
    const stop = new AbortController();
    const p = renderClip(d, await job(), { stallMs: 10_000, signal: stop.signal });
    setTimeout(() => stop.abort(), 30);
    await expect(p).rejects.toThrow("canceled");
    expect(d.calls).toBe(1);
  });
});
