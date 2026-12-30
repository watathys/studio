import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FPS, mixFile, mixFolder, resolutionSize, type RenderShotRow, type ShotClipRow, type ShotList } from "@lore/shared";
import type { ClipDriver, ClipJob } from "../driver";
import { FFMPEG, run } from "../media";
import type { JobContext } from "../../jobs/types";
import type { RenderPatch, RenderStore, ShotPatch, ShotSeed } from "../store";

export const tmpDir = (prefix = "render-test-") => fs.mkdtemp(path.join(os.tmpdir(), prefix));

/** An in-memory RenderStore. Files of the `renders` bucket live in a Map. */
export class FakeStore implements RenderStore {
  files = new Map<string, Buffer>();
  clips = new Map<string, ShotClipRow>();
  shots = new Map<string, RenderShotRow>();
  renders = new Map<string, RenderPatch>();
  uploads: string[] = [];

  constructor(private list: ShotList) {}

  async signFootage(paths: string[]) {
    return Object.fromEntries(paths.map((p) => [p, `https://files.test/${p}`]));
  }
  async loadShotList() {
    return this.list;
  }
  async getClip(key: string) {
    return this.clips.get(key) ?? null;
  }
  async saveClip(row: Pick<ShotClipRow, "key" | "path" | "frames" | "thumb" | "bytes">) {
    const now = new Date().toISOString();
    this.clips.set(row.key, { ...row, created_at: now, last_used_at: now });
  }
  async touchClips() {}
  async deleteClip(key: string) {
    this.clips.delete(key);
  }
  async downloadFile(p: string, to: string) {
    const body = this.files.get(p);
    if (!body) return false;
    await fs.writeFile(to, body);
    return true;
  }
  async uploadFile(p: string, file: string) {
    this.uploads.push(p);
    this.files.set(p, await fs.readFile(file));
  }
  async seedShots(jobId: string, projectId: string, shots: ShotSeed[]) {
    for (const s of shots) {
      this.shots.set(`${jobId}/${s.shot_id}`, {
        id: crypto.randomUUID(), job_id: jobId, project_id: projectId, ...s, status: "queued", thumb: null, attempts: 0, qa: null, error: null, updated_at: new Date().toISOString(),
      });
    }
  }
  async updateShot(jobId: string, shotId: string, patch: ShotPatch) {
    const row = this.shots.get(`${jobId}/${shotId}`);
    if (!row) throw new Error(`no render_shots row ${jobId}/${shotId}`);
    Object.assign(row, patch);
  }
  async listShots(jobId: string) {
    return [...this.shots.values()].filter((s) => s.job_id === jobId).sort((a, b) => a.position - b.position);
  }
  async setRender(renderId: string, patch: RenderPatch) {
    this.renders.set(renderId, { ...this.renders.get(renderId), ...patch });
  }
}

/** A 48 kHz mono wav of a quiet sine, `frames` long, loud enough to measure about -16 LUFS. */
export async function makeMix(store: FakeStore, projectId: string, version: number, letter: string, frames: number, opts: { amplitude?: number } = {}) {
  const dir = await tmpDir();
  const file = path.join(dir, "mix.wav");
  const amp = opts.amplitude ?? 0.25;
  await run(FFMPEG, ["-y", "-v", "error", "-f", "lavfi", "-i", `aevalsrc=${amp}*sin(2*PI*440*t):s=48000:d=${frames / FPS}`, "-ac", "1", "-c:a", "pcm_s16le", file]);
  store.files.set(`${mixFolder(projectId, version)}/${mixFile(letter)}`, await fs.readFile(file));
  await fs.rm(dir, { recursive: true, force: true });
}

export type Behavior = "ok" | "black" | "frozen" | "hang" | "wrong-length";

/**
 * A ClipDriver that draws moving test patterns with ffmpeg, at the right size and frame count. `behave` decides, per
 * call, whether the clip comes out fine, black, frozen, never finishes, or one frame short.
 */
export class FakeDriver implements ClipDriver {
  calls: { shotId?: string; hook: string; from: number; to: number }[] = [];
  resets = 0;
  constructor(private behave: (job: ClipJob, call: number) => Behavior = () => "ok") {}

  async render(job: ClipJob, hooks: { onRendered(n: number): void; signal: AbortSignal }) {
    const call = this.calls.filter((c) => c.from === job.from && c.hook === job.hook).length;
    this.calls.push({ hook: job.hook, from: job.from, to: job.to });
    const how = this.behave(job, call);
    const { width, height } = resolutionSize(job.resolution);
    let frames = job.to - job.from + 1;
    if (how === "wrong-length") frames -= 1;
    if (how === "hang") {
      await new Promise<void>((_, reject) => hooks.signal.addEventListener("abort", () => reject(new Error("canceled")), { once: true }));
    }
    const source =
      how === "black" ? `color=c=black:s=${width}x${height}:r=${FPS}`
      : how === "frozen" ? `color=c=0x6a8caf:s=${width}x${height}:r=${FPS},drawbox=x=40:y=60:w=200:h=300:color=0xf2b84b:t=fill,drawgrid=w=60:h=80:t=2:c=white@0.6`
      : `testsrc2=s=${width}x${height}:r=${FPS}`;
    await run(FFMPEG, ["-y", "-v", "error", "-f", "lavfi", "-i", source, "-frames:v", String(frames), "-c:v", "libx264", "-crf", String(job.quality.crf), "-preset", "veryfast", "-pix_fmt", "yuv420p", "-an", job.out]);
    hooks.onRendered(frames);
  }
  async reset() {
    this.resets++;
  }
  async close() {}
}

export function fakeContext(over: Partial<JobContext> = {}): JobContext & { reports: { label: string; done: number; total: number }[] } {
  const reports: { label: string; done: number; total: number }[] = [];
  return { jobId: "job-1", signal: new AbortController().signal, progress: (p) => reports.push(p), reports, ...over };
}
