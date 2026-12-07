// A real render: Remotion + headless Chrome + the Lantern Pro scene. Slow (a minute or two, plus a one-time Chrome
// download), so it only runs when asked:   RENDER_SMOKE=1 pnpm --filter @lore/worker-render test remotion.smoke
import fs from "node:fs/promises";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { ShotList } from "@lore/shared";
import { clipPlan } from "@lore/renderer/clips";
import { konbiniStory } from "@lore/renderer/samples";
import { scanFrames } from "../../qa/frames";
import { renderClip } from "../clip";
import { clipJobFor, packVersionOf, type Session, type Unit } from "../session";
import { grayFrames, probeVideo } from "../media";
import { remotionDriver } from "../remotion";
import { HOOK_LETTERS, videoPath, type HookLetter } from "@lore/shared";
import { videoFrames } from "@lore/renderer/clips";
import { runQaJob } from "../../qa/run-qa-job";
import { ClipLibrary } from "../library";
import { runVideoJob } from "../run-video-job";
import { FakeStore, fakeContext, makeMix, tmpDir } from "./fakes";

const run = process.env.RENDER_SMOKE ? describe : describe.skip;

// Hook B has one shot fewer than hook A, so the body starts one shot earlier in B's timeline.
const hookB = konbiniStory.shots.filter((s) => s.part === "hook_B");
const dropped = hookB.at(-1)!;
const uneven: ShotList = {
  ...konbiniStory,
  shots: konbiniStory.shots.filter((s) => s.id !== dropped.id).map((s) => (s.id === hookB.at(-2)!.id ? { ...s, end: dropped.end } : s)),
};

const opts = { packVersion: packVersionOf(null), resolution: "540x960" as const };
const session = (hook: "A" | "B", list: ShotList): Session => ({
  projectId: "p", version: 1, kind: "draft", resolution: "540x960", packVersion: opts.packVersion, list, hooks: [hook], plans: { [hook]: clipPlan(list, hook, opts) }, units: [],
});

run("real Remotion render", () => {
  const driver = remotionDriver({ concurrency: 2 });
  afterAll(() => driver.close());

  const draw = async (hook: "A" | "B", pick: (u: ReturnType<typeof clipPlan>) => ReturnType<typeof clipPlan>[number], list: ShotList = konbiniStory) => {
    const plan = clipPlan(list, hook, opts);
    const clip = pick(plan);
    const unit: Unit = { ...clip, index: 0 };
    const out = path.join(await tmpDir("smoke-"), `${clip.shotId}.mp4`);
    // Keep it short: at most 40 frames of the shot.
    const job = { ...clipJobFor(session(hook, list), unit, out), to: Math.min(clip.to, clip.from + 39) };
    await renderClip(driver, job, { stallMs: 240_000 });
    const frames: Uint8Array[] = [];
    for await (const f of grayFrames(out)) frames.push(f);
    return { out, frames, job, clip };
  };

  it("draws a clip with the right size and frame count", async () => {
    const { out, job } = await draw("A", (p) => p[0]!);
    const info = await probeVideo(out);
    expect([info.width, info.height]).toEqual([540, 960]);
    expect(info.frames).toBe(job.to - job.from + 1);
  }, 600_000);

  it("a body shot looks the same under hook A and hook B (so it can be drawn once)", async () => {
    const body = (p: ReturnType<typeof clipPlan>) => p.find((c) => c.part === "body" && c.position >= 2)!;
    // Several body shots, so a camera side or whip direction that followed the global index would show.
    for (const n of [2, 3, 4]) {
      const pickN = (p: ReturnType<typeof clipPlan>) => p.filter((c) => c.part === "body")[n]!;
      const a = await draw("A", pickN, uneven);
      const b = await draw("B", pickN, uneven);
      expect(a.clip.key).toBe(b.clip.key);
      expect(a.clip.position).not.toBe(b.clip.position); // really at different places in the two timelines
      let worst = 0;
      a.frames.forEach((f, i) => {
        let sum = 0;
        for (let k = 0; k < f.length; k++) sum += Math.abs(f[k]! - b.frames[i]![k]!);
        worst = Math.max(worst, sum / f.length);
      });
      console.log(`body shot ${a.clip.shotId}: worst mean difference, hook A vs hook B = ${worst.toFixed(3)} / 255`);
      expect(worst).toBeLessThan(0.5);
    }
    const a = await draw("A", body);
    const b = await draw("B", body);
    expect(a.clip.shotId).toBe(b.clip.shotId);
    expect(a.clip.key).toBe(b.clip.key);
    expect(a.frames.length).toBe(b.frames.length);
    let worst = 0;
    a.frames.forEach((f, i) => {
      let sum = 0;
      for (let k = 0; k < f.length; k++) sum += Math.abs(f[k]! - b.frames[i]![k]!);
      worst = Math.max(worst, sum / f.length);
    });
    console.log(`body shot ${a.clip.shotId}: worst mean difference between hook A and B frames = ${worst.toFixed(3)} / 255`);
    expect(worst).toBeLessThan(0.5);
  }, 900_000);

  it("the QA frame checks pass on real frames (no false alarms on a real scene)", async () => {
    for (const pick of [(p: ReturnType<typeof clipPlan>) => p[0]!, (p: ReturnType<typeof clipPlan>) => p.find((c) => c.part === "body")!]) {
      const { frames, clip } = await draw("A", pick);
      const flags = scanFrames(frames, { first: clip.position === 0 });
      console.log(`${clip.shotId}: ${flags.length ? flags.map((f) => f.message).join("; ") : "clean"}`);
      expect(flags).toEqual([]);
    }
    await fs.rm(path.join(process.cwd(), ".remotion-smoke"), { recursive: true, force: true });
  }, 900_000);

  it("a whole draft of the sample story: draw, join, mix, check", async () => {
    const store = new FakeStore(konbiniStory);
    const project = "11111111-1111-4111-8111-111111111111";
    for (const l of HOOK_LETTERS) await makeMix(store, project, 1, l, videoFrames(konbiniStory, l));
    const ids = Object.fromEntries(HOOK_LETTERS.map((l, i) => [l, `00000000-0000-4000-8000-00000000000${i + 1}`])) as Record<HookLetter, string>;
    const library = new ClipLibrary(store, await tmpDir("smoke-clips-"));
    const deps = { store, library, driver, workDir: await tmpDir("smoke-work-"), ctx: fakeContext({ jobId: "render-job" }) };

    const started = Date.now();
    const result = await runVideoJob({ kind: "draft", version: 1, style_kind: "3d", style_version_id: null, resolution: "540x960", renders: ids }, project, deps);
    console.log(`draft: ${result.clips} clips drawn in ${((Date.now() - started) / 1000).toFixed(0)} s, ${result.cached} cached`);
    for (const l of HOOK_LETTERS) expect((await probeFromStore(store, videoPath(project, "draft", 1, l))).frames).toBe(videoFrames(konbiniStory, l));

    const qa = await runQaJob(
      { kind: "draft", version: 1, style_kind: "3d", style_version_id: null, resolution: "540x960", render_job_id: "render-job", renders: ids },
      project,
      { ...deps, workDir: await tmpDir("smoke-qa-"), ctx: fakeContext({ jobId: "qa-job" }), shotsJobId: "render-job" },
    );
    console.log(`QA: ${JSON.stringify(qa)}`);
    expect(qa).toEqual({ remaining: [], fixed: [], videos: {} });
  }, 1_800_000);
});

async function probeFromStore(store: FakeStore, p: string) {
  const dir = await tmpDir("smoke-probe-");
  const file = path.join(dir, "v.mp4");
  await fs.writeFile(file, store.files.get(p)!);
  return probeVideo(file);
}
