import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { openBrowser, renderMedia, selectComposition, makeCancelSignal, type HeadlessBrowser } from "@remotion/renderer";
import { resolutionSize, type ShotList } from "@lore/shared";
import { FRAME_TIMEOUT_MS } from "./clip";
import type { ClipDriver, ClipHooks, ClipJob } from "./driver";
import { browserOptions, getServeUrl, glBackend } from "./bundle";

type Composition = Awaited<ReturnType<typeof selectComposition>>;

/**
 * Draws clips with Remotion and headless Chrome. One browser stays open between clips (starting Chrome and loading the
 * 3D engine is the slow part); `reset()` throws it away after a freeze. Frames inside a clip render in parallel tabs.
 */
export function remotionDriver(opts: { concurrency?: number } = {}): ClipDriver {
  const concurrency = opts.concurrency ?? Math.max(1, Math.floor(os.cpus().length / 2));
  let browser: HeadlessBrowser | undefined;
  const compositions = new Map<string, Composition>();

  const getBrowser = async () =>
    (browser ??= await openBrowser("chrome", browserOptions()));

  async function composition(url: string, { list, hook, footageUrls }: ClipJob, b: HeadlessBrowser): Promise<Composition> {
    // Keyed by the list's identity: a job passes the same object for all of its clips.
    const key = `${hook}:${(listIds.get(list) ?? listIds.set(list, ++nextId).get(list))}`;
    let c = compositions.get(key);
    if (!c) {
      c = await selectComposition({ serveUrl: url, id: "StoryShort", inputProps: { shotList: list, hook, footageUrls }, puppeteerInstance: b });
      compositions.set(key, c);
    }
    return c;
  }
  const listIds = new WeakMap<ShotList, number>();
  let nextId = 0;

  return {
    async render(job: ClipJob, hooks: ClipHooks) {
      const url = await getServeUrl();
      const b = await getBrowser();
      const comp = await composition(url, job, b);
      const { cancelSignal, cancel } = makeCancelSignal();
      const onAbort = () => cancel();
      hooks.signal.addEventListener("abort", onAbort, { once: true });
      try {
        await fs.mkdir(path.dirname(job.out), { recursive: true });
        await renderMedia({
          composition: comp,
          serveUrl: url,
          inputProps: { shotList: job.list, hook: job.hook, footageUrls: job.footageUrls },
          codec: "h264",
          outputLocation: job.out,
          frameRange: [job.from, job.to],
          scale: resolutionSize(job.resolution).scale,
          crf: job.quality.crf,
          x264Preset: job.quality.preset,
          pixelFormat: "yuv420p",
          colorSpace: "bt709",
          muted: true,
          imageFormat: "jpeg",
          jpegQuality: 92,
          concurrency,
          timeoutInMilliseconds: FRAME_TIMEOUT_MS,
          chromiumOptions: { gl: glBackend() },
          puppeteerInstance: b,
          cancelSignal,
          overwrite: true,
          logLevel: process.env.RENDER_DEBUG ? "verbose" : "error",
          // `renderedFrames` is what the watchdog needs; `encodedFrames` keeps rising while Chrome is frozen.
          onProgress: (p) => hooks.onRendered(p.renderedFrames),
        });
      } finally {
        hooks.signal.removeEventListener("abort", onAbort);
      }
    },

    async reset() {
      const b = browser;
      browser = undefined;
      compositions.clear();
      await b?.close({ silent: true }).catch(() => undefined);
    },

    async close() {
      await this.reset();
    },
  };
}
