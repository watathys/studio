// Render stills of shots to look at them: one PNG per shot (at its middle, start or end), plus a contact sheet per
// sample. Usage (from packages/renderer):
//   pnpm stills -- --sample konbini-story --hook A            # every shot of hook A + the body
//   pnpm stills -- --sample all --hook C --at start --shots A1,b2
//   pnpm stills -- --sample konbini-story --hook A --frames 20,50   # exact frames
// Output goes to out/stills/<sample>-<hook>/ (git-ignored).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import type { HookLetter } from "@lore/shared";
import { SAMPLES } from "../src/samples";
import { buildTimeline } from "../src/timeline";
import { hitmapAt } from "../src/hitmap";
import { buildPlan, scenePlanOf } from "../src/lantern-pro/plan";

// the pack's planner without its WebGL scene
const planner = { slug: "lantern-pro", plan: (l: never, h: HookLetter) => scenePlanOf(buildPlan(l, h), (() => null) as never) };
const boxes = process.argv.includes("--boxes");

const arg = (k: string, d?: string) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : d; };
const sampleArg = arg("sample", "all")!;
const hook = (arg("hook", "A") as HookLetter);
const at = arg("at", "mid")!;
const only = arg("shots")?.split(",");
const frames = arg("frames")?.split(",").map(Number);
const props = JSON.parse(arg("props", "{}")!);
const outRoot = path.resolve("out/stills");

const main = async () => {
  const serveUrl = await bundle({ entryPoint: path.resolve("src/entry.ts"), onProgress: () => undefined });
  const browser = await openBrowser("chrome", { chromiumOptions: { gl: "angle" }, chromeMode: "headless-shell" });
  for (const s of SAMPLES.filter((x) => sampleArg === "all" || x.id === sampleArg)) {
    const id = `${s.id}-${hook}`;
    const comp = await selectComposition({ serveUrl, id, puppeteerInstance: browser, inputProps: props });
    const tl = buildTimeline(s.shotList, hook);
    const dir = path.join(outRoot, id);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const targets = frames
      ? frames.map((f) => ({ name: `f${String(f).padStart(4, "0")}`, frame: f }))
      : tl.shots.filter((p) => !only || only.includes(p.shot.id)).map((p) => ({
          name: p.shot.id,
          frame: Math.min(p.b - 1, at === "start" ? p.a + 2 : at === "end" ? p.b - 2 : Math.floor((p.a + p.b) / 2)),
        }));
    const files: string[] = [];
    for (const t of targets) {
      const output = path.join(dir, `${t.name}.png`);
      await renderStill({ composition: comp, serveUrl, frame: t.frame, output, puppeteerInstance: browser, inputProps: props, overwrite: true });
      if (boxes) {
        const hm = hitmapAt(planner as never, s.shotList, hook, t.frame);
        const draw = hm.objects.map((o) => `drawbox=x=${Math.round(o.box.x)}:y=${Math.round(o.box.y)}:w=${Math.max(2, Math.round(o.box.w))}:h=${Math.max(2, Math.round(o.box.h))}:color=${o.kind === "character" ? "lime" : "red"}@0.9:t=6`).join(",");
        if (draw) {
          const tmp = output.replace(".png", "-boxes.png");
          execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", output, "-vf", draw, tmp]);
          fs.renameSync(tmp, output);
        }
      }
      files.push(output);
      console.log(`${id} ${t.name} @${t.frame}`);
    }
    const cols = Math.min(files.length, 5);
    const sheet = path.join(outRoot, `${id}-sheet.png`);
    const args = files.flatMap((f) => ["-i", f]);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args, "-filter_complex",
      `${files.map((_, i) => `[${i}:v]scale=432:768[s${i}]`).join(";")};${files.map((_, i) => `[s${i}]`).join("")}xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % cols) * 432}_${Math.floor(i / cols) * 768}`).join("|")}[o]`,
      "-map", "[o]", "-frames:v", "1", sheet]);
    console.log(`sheet: ${sheet}`);
  }
  await browser.close({ silent: true });
};
main().catch((e) => { console.error(e); process.exit(1); });
