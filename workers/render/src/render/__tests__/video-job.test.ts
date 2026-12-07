import fs from "node:fs/promises";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { HOOK_LETTERS, videoPath, type HookLetter, type RenderJobPayload, type ShotList } from "@lore/shared";
import { validShotList, withShot } from "@lore/shared/fixtures";
import { videoFrames } from "@lore/renderer/clips";
import { ClipLibrary } from "../library";
import { probeVideo } from "../media";
import type { RenderDeps } from "../produce";
import { runShotJob } from "../run-shot-job";
import { runVideoJob } from "../run-video-job";
import { FakeDriver, FakeStore, fakeContext, makeMix, tmpDir } from "./fakes";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const ids = Object.fromEntries(HOOK_LETTERS.map((l, i) => [l, `00000000-0000-4000-8000-00000000000${i + 1}`])) as Record<HookLetter, string>;
const draft = (over: Partial<Extract<RenderJobPayload, { kind: "draft" }>> = {}): Extract<RenderJobPayload, { kind: "draft" }> => ({
  kind: "draft", version: 1, style_kind: "3d", style_version_id: null, resolution: "540x960", renders: ids, ...over,
});

async function setup(list: ShotList = validShotList(), driver = new FakeDriver()) {
  const store = new FakeStore(list);
  for (const l of HOOK_LETTERS) await makeMix(store, PROJECT, 1, l, videoFrames(list, l));
  const cache = await tmpDir("clips-");
  const library = new ClipLibrary(store, cache);
  const make = async (jobId = "job-1"): Promise<RenderDeps & { ctx: ReturnType<typeof fakeContext> }> => ({
    store, library, driver, workDir: await tmpDir("work-"), ctx: fakeContext({ jobId }), stallMs: 30_000,
  });
  return { store, driver, library, make, cache };
}

async function probeUpload(store: FakeStore, p: string) {
  const dir = await tmpDir();
  const file = path.join(dir, "v.mp4");
  await fs.writeFile(file, store.files.get(p)!);
  const info = await probeVideo(file);
  await fs.rm(dir, { recursive: true, force: true });
  return info;
}

describe("draft job", () => {
  let t: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    t = await setup();
  });

  it("draws every distinct shot once (the body is shared by all five hooks) and makes five videos with sound", async () => {
    const list = validShotList();
    const deps = await t.make();
    const result = await runVideoJob(draft(), PROJECT, deps);

    const bodyShots = list.shots.filter((s) => s.part === "body").length;
    const hookShots = list.shots.length - bodyShots;
    expect(t.driver.calls).toHaveLength(hookShots + bodyShots); // not 5 x body
    expect(result.clips).toBe(hookShots + bodyShots);
    expect(result.cached).toBe(0);
    expect(result.silent).toBe(false);

    for (const l of HOOK_LETTERS) {
      const p = videoPath(PROJECT, "draft", 1, l);
      expect(result.videos[l]).toBe(p);
      const info = await probeUpload(t.store, p);
      expect(info.frames).toBe(videoFrames(list, l));
      expect([info.width, info.height]).toEqual([540, 960]);
      expect(info.audio?.codec).toBe("aac");
      expect(info.audio!.durationS).toBeCloseTo(info.frames / 30, 1);
      expect(t.store.renders.get(ids[l])).toMatchObject({ status: "succeeded", progress: 100, path: p });
    }
  }, 120_000);

  it("shows 'Rendering draft: shot N of M' and fills in the contact sheet", async () => {
    const deps = await t.make();
    await runVideoJob(draft(), PROJECT, deps);
    const labels = deps.ctx.reports.map((r) => r.label);
    const total = deps.ctx.reports[0]!.total;
    expect(labels[0]).toBe(`Rendering draft: shot 1 of ${total}`);
    expect(labels).toContain(`Rendering draft: shot ${total} of ${total}`);
    const done = deps.ctx.reports.map((r) => r.done);
    expect(done).toEqual([...done].sort((a, b) => a - b));
    const shots = await t.store.listShots("job-1");
    expect(shots).toHaveLength(total);
    expect(shots.every((s) => s.status === "done" && s.thumb?.startsWith("data:image/jpeg;base64,"))).toBe(true);
    expect(shots.map((s) => s.position)).toEqual(shots.map((_, i) => i));
  }, 120_000);

  it("uses the cache the second time: nothing is drawn, the videos are made again from the clips", async () => {
    await runVideoJob(draft(), PROJECT, await t.make("job-1"));
    const before = t.driver.calls.length;
    const result = await runVideoJob(draft(), PROJECT, await t.make("job-2"));
    expect(t.driver.calls.length).toBe(before);
    expect(result.cached).toBe(result.clips);
    expect((await t.store.listShots("job-2")).every((s) => s.status === "cached")).toBe(true);
  }, 120_000);

  it("draws again only the shots that changed", async () => {
    await runVideoJob(draft(), PROJECT, await t.make("job-1"));
    const before = t.driver.calls.length;
    const edited = withShot(validShotList(), "b4", { set: "cafe" });
    const store2 = new FakeStore(edited);
    store2.files = t.store.files;
    store2.clips = t.store.clips;
    const library = new ClipLibrary(store2, t.cache);
    await runVideoJob(draft(), PROJECT, { store: store2, library, driver: t.driver, workDir: await tmpDir(), ctx: fakeContext({ jobId: "job-2" }) });
    expect(t.driver.calls.length - before).toBe(1);
  }, 120_000);

  it("a final at another size draws everything again (the resolution is in the key)", async () => {
    const only = { renders: { A: ids.A } };
    await runVideoJob(draft(only), PROJECT, await t.make("job-1"));
    const before = t.driver.calls.length;
    const deps = await t.make("job-2");
    const result = await runVideoJob({ ...draft(only), kind: "final", resolution: "1080x1920" } as never, PROJECT, deps);
    expect(result.cached).toBe(0);
    expect(t.driver.calls.length - before).toBe(result.clips);
    expect((await probeUpload(t.store, videoPath(PROJECT, "final", 1, "A"))).width).toBe(1080);
  }, 180_000);

  it("makes a silent video and says so when the mix is missing", async () => {
    for (const k of [...t.store.files.keys()]) if (k.endsWith("mix_C.wav")) t.store.files.delete(k);
    const result = await runVideoJob(draft(), PROJECT, await t.make());
    expect(result.silent).toBe(true);
    expect((await probeUpload(t.store, result.videos.C!)).audio).toBeNull();
    expect((await probeUpload(t.store, result.videos.A!)).audio).not.toBeNull();
  }, 120_000);

  it("fails the renders rows and the shot row when a shot cannot be drawn", async () => {
    const driver = new FakeDriver((job) => (job.hook === "B" && job.from === 0 ? "wrong-length" : "ok"));
    const t2 = await setup(validShotList(), driver);
    await expect(runVideoJob(draft(), PROJECT, await t2.make())).rejects.toThrow(/B1 could not be rendered.*29 frames, expected 30/);
    expect(t2.store.renders.get(ids.A)).toMatchObject({ status: "failed" });
    expect((await t2.store.listShots("job-1")).find((s) => s.shot_id === "B1")).toMatchObject({ status: "failed" });
  }, 120_000);

  it("only renders the hooks it is asked for", async () => {
    const result = await runVideoJob(draft({ renders: { B: ids.B } }), PROJECT, await t.make());
    expect(Object.keys(result.videos)).toEqual(["B"]);
    const list = validShotList();
    expect(result.clips).toBe(list.shots.filter((s) => s.part === "body" || s.part === "hook_B").length);
  }, 120_000);
});

describe("shot job", () => {
  it("renders one shot into the cache and points the render row at it", async () => {
    const t = await setup();
    const deps = await t.make("job-s");
    const result = await runShotJob(
      { kind: "shot", version: 1, style_kind: "3d", style_version_id: null, render_id: ids.A, shot_id: "b2", hook: "A", resolution: "540x960" },
      PROJECT,
      deps,
    );
    expect(result.clips).toBe(1);
    expect(t.driver.calls).toHaveLength(1);
    const row = t.store.renders.get(ids.A)!;
    expect(row.status).toBe("succeeded");
    expect(t.store.files.has(row.path!)).toBe(true);
  }, 60_000);

  it("rejects a shot that is not in that hook", async () => {
    const t = await setup();
    await expect(
      runShotJob({ kind: "shot", version: 1, style_kind: "3d", style_version_id: null, render_id: ids.A, shot_id: "C1", hook: "A", resolution: "540x960" }, PROJECT, await t.make()),
    ).rejects.toThrow("not in hook A");
  });
});
