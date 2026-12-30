import fs from "node:fs/promises";
import path from "node:path";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { HOOK_LETTERS, type HookLetter, type ShotList } from "@lore/shared";
import { browserOptions, getServeUrl } from "../render/bundle";
import { STILL_JPEG_QUALITY, STILL_SCALE } from "./constants";
import type { StillTarget } from "./plan-stills";


/**
 * Renders each target at half size into `dir/<shotId>.jpg` with the production composition (StoryShort).
 * Returns shot id -> file. `onProgress` gets a 0-100 number after each still.
 */
export async function renderStillFiles(
  list: ShotList,
  targets: StillTarget[],
  dir: string,
  onProgress?: (percent: number) => void,
  footageUrls: Record<string, string> = {},
): Promise<Map<string, string>> {
  const url = await getServeUrl();
  const browser = await openBrowser("chrome", browserOptions());
  const files = new Map<string, string>();
  try {
    await fs.mkdir(dir, { recursive: true });
    const compositions = new Map<HookLetter, Awaited<ReturnType<typeof selectComposition>>>();
    for (const letter of HOOK_LETTERS) {
      if (!targets.some((t) => t.hook === letter)) continue;
      compositions.set(letter, await selectComposition({ serveUrl: url, id: "StoryShort", inputProps: { shotList: list, hook: letter, footageUrls }, puppeteerInstance: browser }));
    }
    for (const [i, t] of targets.entries()) {
      const output = path.join(dir, `${t.shotId}.jpg`);
      await renderStill({
        composition: compositions.get(t.hook)!,
        serveUrl: url,
        frame: t.frame,
        output,
        scale: STILL_SCALE,
        imageFormat: "jpeg",
        jpegQuality: STILL_JPEG_QUALITY,
        inputProps: { shotList: list, hook: t.hook, footageUrls },
        puppeteerInstance: browser,
        overwrite: true,
      });
      files.set(t.shotId, output);
      onProgress?.(Math.round(((i + 1) / targets.length) * 100));
    }
  } finally {
    await browser.close({ silent: true });
  }
  return files;
}
