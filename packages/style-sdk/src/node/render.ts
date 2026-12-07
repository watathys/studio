import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { openBrowser, renderMedia, renderStill, selectComposition, type HeadlessBrowser } from "@remotion/renderer";
import type { CheckFinding } from "@lore/shared";
import type { SampleShotList } from "../samples";
import { SDK_DIR, SDK_ENTRY } from "./paths";
import { judgeStills, stillFrames, type StillRecord } from "./stills";

const require = createRequire(import.meta.url);

export interface RenderOptions {
  /** The built (browser) bundle of the pack. */
  bundleFile: string;
  outDir: string;
  samples: SampleShotList[];
  /** 0.5 = 540 x 960. Default 0.5. */
  scale?: number;
  /** Also render the first sample's hook as a short mp4. */
  preview?: boolean;
  /** Per frame, ms. Default 60 000. */
  timeoutMs?: number;
  onProgress?: (message: string) => void;
}

export interface RenderOutput {
  stills: StillRecord[];
  /** Relative to outDir. */
  preview?: string;
  findings: CheckFinding[];
}

const optional = (spec: string): string | null => {
  try {
    return path.dirname(require.resolve(`${spec}/package.json`, { paths: [SDK_DIR] }));
  } catch {
    return null;
  }
};

/** Chrome's GL backend: `angle` on a Mac, `swangle` (software) elsewhere. */
export const glBackend = () => (process.env.RENDER_GL || (process.platform === "darwin" ? "angle" : "swangle")) as "angle" | "swangle";

const browserOptions = () => {
  const executable = process.env.RENDER_CHROME_PATH;
  return {
    chromiumOptions: { gl: glBackend() },
    ...(executable ? { browserExecutable: executable } : { chromeMode: "headless-shell" as const }),
  };
};

/** Bundles the harness (the SDK's Remotion root around the pack) with Remotion. All packs share one copy of react and remotion. */
export async function bundleHarness(bundleFile: string, outDir: string): Promise<string> {
  const shared = require.resolve("@lore/shared", { paths: [SDK_DIR] });
  const extra: Record<string, string> = {};
  for (const name of ["three", "@react-three/fiber", "@remotion/three"]) {
    const dir = optional(name);
    if (dir) extra[name] = dir;
  }
  return bundle({
    entryPoint: path.join(SDK_DIR, "src/node/harness/entry.tsx"),
    outDir: path.join(outDir, "serve"),
    enableCaching: false,
    onProgress: () => undefined,
    webpackOverride: (config) => ({
      ...config,
      resolve: {
        ...config.resolve,
        // Searched after Remotion's own aliases; the SDK's node_modules supplies react, remotion and the optional 3D packages.
        modules: [path.join(SDK_DIR, "node_modules"), ...(config.resolve?.modules ?? ["node_modules"])],
        alias: {
          ...(config.resolve?.alias as Record<string, string> | undefined),
          "lore-pack$": path.resolve(bundleFile),
          "@lore/style-sdk$": SDK_ENTRY,
          "@lore/shared$": shared,
          ...extra,
        },
      },
    }),
  });
}

/**
 * Renders stills (and optionally a short clip) of the sample ShotLists with the pack's own Composition, in the same
 * Remotion setup the production render uses, and judges them: errors in the page, blank frames, frames that never
 * change.
 */
export async function renderSamples(o: RenderOptions): Promise<RenderOutput> {
  const scale = o.scale ?? 0.5;
  const timeout = o.timeoutMs ?? 60_000;
  const log = o.onProgress ?? (() => undefined);
  const findings: CheckFinding[] = [];
  const stills: StillRecord[] = [];
  await fs.mkdir(path.join(o.outDir, "stills"), { recursive: true });

  log("Bundling the render page");
  const serveUrl = await bundleHarness(o.bundleFile, o.outDir);

  const consoleErrors = new Set<string>();
  let browser: HeadlessBrowser | undefined;
  let preview: string | undefined;
  try {
    browser = await openBrowser("chrome", browserOptions());
    for (const sample of o.samples) {
      log(`Rendering sample "${sample.id}"`);
      try {
        const composition = await selectComposition({
          serveUrl, id: "StoryShort", inputProps: { shotList: sample.shotList, hook: "A" }, puppeteerInstance: browser, timeoutInMilliseconds: timeout,
        });
        for (const f of stillFrames(sample)) {
          const file = `stills/${sample.id}-${String(stills.filter((s) => s.sample === sample.id).length + 1).padStart(2, "0")}.png`;
          await renderStill({
            // Remotion hands the component the composition's own resolved props, so the hook is set there, not only in inputProps.
            composition: { ...composition, props: { ...composition.props, hook: f.hook } }, serveUrl, frame: f.frame, scale, imageFormat: "png", output: path.join(o.outDir, file), overwrite: true,
            inputProps: { shotList: sample.shotList, hook: f.hook }, puppeteerInstance: browser, timeoutInMilliseconds: timeout,
            onBrowserLog: (l) => { if (l.type === "error") consoleErrors.add(l.text.slice(0, 200)); },
          });
          const bytes = new Uint8Array(await fs.readFile(path.join(o.outDir, file)));
          stills.push({ file, sample: sample.id, hook: f.hook, frame: f.frame, label: f.label, bytes: bytes.length, hash: createHash("sha1").update(bytes).digest("hex") });
        }
        if (o.preview && sample === o.samples[0]) {
          preview = "preview.mp4";
          await renderMedia({
            composition, serveUrl, codec: "h264", outputLocation: path.join(o.outDir, preview), overwrite: true, muted: true, scale,
            frameRange: [0, Math.min(composition.durationInFrames, 90) - 1], inputProps: { shotList: sample.shotList, hook: "A" },
            puppeteerInstance: browser, timeoutInMilliseconds: timeout, concurrency: 2, logLevel: "error",
          });
        }
      } catch (e) {
        findings.push({ level: "error", where: `sample ${sample.id}`, message: `The render failed: ${(e instanceof Error ? e.message : String(e)).split("\n").slice(0, 3).join(" ").slice(0, 400)}` });
      }
    }
  } finally {
    await browser?.close({ silent: true }).catch(() => undefined);
  }

  for (const text of [...consoleErrors].slice(0, 5)) findings.push({ level: "warn", message: `The page logged an error while rendering: ${text}` });
  findings.push(...judgeStills(stills, scale));
  return { stills, ...(preview ? { preview } : {}), findings };
}

