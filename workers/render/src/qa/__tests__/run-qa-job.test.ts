import fs from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HOOK_LETTERS, videoPath, type HookLetter, type QaJobPayload } from "@lore/shared";
import { validShotList } from "@lore/shared/fixtures";
import { videoFrames } from "@lore/renderer/clips";
import { ClipLibrary } from "../../render/library";
import { probeVideo, grayFrames } from "../../render/media";
import { runVideoJob } from "../../render/run-video-job";
import { FakeDriver, FakeStore, fakeContext, makeMix, tmpDir } from "../../render/__tests__/fakes";
import { runQaJob } from "../run-qa-job";

const PROJECT = "11111111-1111-4111-8111-111111111111";
const ids = Object.fromEntries(HOOK_LETTERS.map((l, i) => [l, `00000000-0000-4000-8000-00000000000${i + 1}`])) as Record<HookLetter, string>;
const only: Partial<Record<HookLetter, string>> = { A: ids.A };

async function run(behave: ConstructorParameters<typeof FakeDriver>[0], opts: { amplitude?: number } = {}) {
  const list = validShotList();
  const store = new FakeStore(list);
  await makeMix(store, PROJECT, 1, "A", videoFrames(list, "A"), opts);
  const driver = new FakeDriver(behave);
  const library = new ClipLibrary(store, await tmpDir("clips-"));
  const base = { store, library, driver, stallMs: 30_000 };

  await runVideoJob(
    { kind: "draft", version: 1, style_kind: "3d", style_version_id: null, resolution: "540x960", renders: only },
    PROJECT,
    { ...base, workDir: await tmpDir(), ctx: fakeContext({ jobId: "render-job" }) },
  );
  const callsAfterRender = driver.calls.length;
  const payload: QaJobPayload = { kind: "draft", version: 1, style_kind: "3d", style_version_id: null, resolution: "540x960", render_job_id: "render-job", renders: only };
  const result = await runQaJob(payload, PROJECT, { ...base, workDir: await tmpDir(), ctx: fakeContext({ jobId: "qa-job" }), shotsJobId: "render-job" });
  return { store, driver, result, callsAfterRender, list };
}

async function blackFrames(store: FakeStore, p: string) {
  const dir = await tmpDir();
  const file = path.join(dir, "v.mp4");
  await fs.writeFile(file, store.files.get(p)!);
  let black = 0;
  for await (const f of grayFrames(file)) if (f.reduce((a, b) => a + b, 0) / f.length < 10) black++;
  await fs.rm(dir, { recursive: true, force: true });
  return black;
}

describe("QA job", () => {
  it("passes a clean draft without drawing anything again", async () => {
    const r = await run(() => "ok");
    expect(r.result).toEqual({ remaining: [], fixed: [], videos: {} });
    expect(r.driver.calls).toHaveLength(r.callsAfterRender);
  }, 120_000);

  it("draws a flagged shot again by itself, and puts the fixed clip in the video", async () => {
    // The first body clip comes out black the first time and fine the second time.
    let blackFrom: number | undefined;
    const r = await run((job, call) => {
      if (blackFrom === undefined && job.hook === "A" && job.from > 90) blackFrom = job.from;
      return job.from === blackFrom && call === 0 ? "black" : "ok";
    });
    expect(r.result.remaining).toEqual([]);
    expect(r.result.fixed).toHaveLength(1);
    expect(r.driver.calls.length - r.callsAfterRender).toBe(1);
    expect(r.result.videos).toEqual({});
    // The finished video has no black frames left.
    expect(await blackFrames(r.store, videoPath(PROJECT, "draft", 1, "A"))).toBe(0);
    const row = (await r.store.listShots("render-job")).find((s) => s.shot_id === r.result.fixed[0]);
    expect(row?.qa).toEqual({ flags: [], fixed: true });
  }, 180_000);

  it("reports a shot that stays bad after the re-renders", async () => {
    let blackFrom: number | undefined; // the first body clip: it always comes out frozen
    const r = await run((job) => {
      if (blackFrom === undefined && job.hook === "A" && job.from > 90) blackFrom = job.from;
      return job.from === blackFrom ? "frozen" : "ok";
    });
    expect(r.result.fixed).toEqual([]);
    expect(r.result.remaining).toHaveLength(1);
    expect(r.result.remaining[0]!.flags.map((f) => f.check)).toContain("frozen");
    expect(r.driver.calls.length - r.callsAfterRender).toBe(2); // two rounds of fixing, then it gives up
  }, 240_000);

  it("flags a video whose audio is far too quiet", async () => {
    const r = await run(() => "ok", { amplitude: 0.01 });
    expect(r.result.videos.A?.map((f) => f.check)).toEqual(["loudness"]);
    const info = await probeVideo(await (async () => {
      const dir = await tmpDir();
      const f = path.join(dir, "v.mp4");
      await fs.writeFile(f, r.store.files.get(videoPath(PROJECT, "draft", 1, "A"))!);
      return f;
    })());
    expect(info.frames).toBe(videoFrames(r.list, "A"));
  }, 120_000);
});
