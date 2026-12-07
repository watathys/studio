import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readConfig, USAGE } from "../../config";
import { ClipLibrary, pruneCache } from "../../render/library";
import { FakeStore } from "../../render/__tests__/fakes";

describe("readConfig", () => {
  it("has sane defaults", () => {
    const c = readConfig([], {});
    expect(c).toMatchObject({ slots: 1, styleKinds: ["2d", "3d"], types: ["render", "qa"], idleExitS: 0, pollS: 3, gl: "angle", cacheGb: 20 });
    expect(c.concurrency).toBeGreaterThanOrEqual(1);
    expect(c.workerId).toContain(String(process.pid));
  });

  it("reads the environment, and flags win over it", () => {
    const env = { RENDER_JOBS: "2", RENDER_CONCURRENCY: "6", RENDER_STYLE_KINDS: "3d", RENDER_GL: "swangle", RENDER_EXIT_WHEN_IDLE_S: "90" };
    expect(readConfig([], env)).toMatchObject({ slots: 2, concurrency: 6, styleKinds: ["3d"], gl: "swangle", idleExitS: 90 });
    expect(readConfig(["--jobs", "1", "--concurrency", "3", "--style-kinds", "2d,3d", "--gl", "egl", "--exit-when-idle", "0", "--worker-id", "mac"], env)).toMatchObject({
      slots: 1, concurrency: 3, styleKinds: ["2d", "3d"], gl: "egl", idleExitS: 0, workerId: "mac",
    });
  });

  it("rejects nonsense with a clear message", () => {
    expect(() => readConfig(["--jobs", "many"], {})).toThrow("--jobs must be a whole number");
    expect(() => readConfig(["--style-kinds", "4d"], {})).toThrow('unknown style kind "4d"');
    expect(() => readConfig([], { RENDER_GL: "metal" })).toThrow("RENDER_GL");
    expect(() => readConfig(["--help"], {})).toThrow(USAGE);
  });
});

describe("local clip cache", () => {
  it("pruneCache removes the least recently used copies first", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "prune-"));
    await fs.mkdir(path.join(dir, "aa"));
    for (const [i, name] of ["old", "mid", "new"].entries()) {
      const f = path.join(dir, "aa", `${name}.mp4`);
      await fs.writeFile(f, Buffer.alloc(1000));
      const t = new Date(Date.now() - (3 - i) * 100_000);
      await fs.utimes(f, t, t);
    }
    expect(await pruneCache(dir, 2500)).toBe(1);
    expect((await fs.readdir(path.join(dir, "aa"))).sort()).toEqual(["mid.mp4", "new.mp4"]);
    expect(await pruneCache(dir, 10_000)).toBe(0);
  });

  it("a cache row whose file is gone from the bucket is dropped and treated as a miss", async () => {
    const store = new FakeStore({} as never);
    const key = "ab".repeat(32);
    await store.saveClip({ key, path: `shot-cache/ab/${key}.mp4`, frames: 30, thumb: null, bytes: 10 });
    const lib = new ClipLibrary(store, await fs.mkdtemp(path.join(os.tmpdir(), "lib-")));
    expect(await lib.lookup(key)).toBeNull();
    expect(await store.getClip(key)).toBeNull();
  });
});
