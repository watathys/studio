// The build's own renderer. It polls lookdev/jobs/*.job, writes to lookdev/out/, and ends each job with lookdev/done/<id>.log
// (last line "OK ..." or "FAILED ..."). It runs in a locked box: it reads and writes this folder only, with no internet.
// One line per job file:
//   stills <30,90,150> [scale=0.5]   -> lookdev/out/<id>_<frame>.jpg
//   clip   <from-to> [scale=0.5]     -> lookdev/out/<id>.mp4 (no sound)
//   audio                            -> runs audio/film_audio.py, which writes audio/mix.wav
//   draft                            -> the whole film at half size, with audio/mix.wav -> out/draft.mp4
//   final  <scale>                   -> the whole film full size (1 = 1080 wide)          -> out/final.mp4
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const COMP = "Film";
const JOBS = "lookdev/jobs", DONE = "lookdev/done", OUT = "lookdev/out";
const STUCK_MS = 6 * 60_000, STILL_MS = 300_000, FRAME_MS = 120_000, BROWSER_IDLE_MS = 5 * 60_000, POLL_MS = 700;
const IDLE_MS = Number(process.env.WORKER_IDLE_EXIT || 900) * 1000;
const PYTHON = process.env.FILM_PYTHON || "python3";
const CHROME = process.env.FILM_CHROME || "";
const chromiumOptions = { gl: process.env.FILM_GL || "angle" };
for (const d of [JOBS, DONE, OUT, "out", "tmp"]) fs.mkdirSync(d, { recursive: true });

let R = null, serveUrl = null, stamp = -1, browser = null, lastUse = 0, beat = Date.now();
// A render that stops moving (a Chrome gone stale after the Mac slept) ends this process; the job is still there and runs again.
setInterval(() => {
  if (Date.now() - beat > STUCK_MS) { console.log("no progress for 6 minutes, restarting"); process.exit(3); }
}, 15_000).unref();

const newest = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []).reduce((m, e) => {
  const p = path.join(dir, e.name);
  return Math.max(m, e.isDirectory() ? newest(p) : fs.statSync(p).mtimeMs);
}, 0);

async function closeBrowser() {
  try { await browser?.close({ silent: true }); } catch { /* already gone */ }
  browser = null;
}

async function ready(say) {
  if (!R) R = { ...(await import("@remotion/renderer")), bundle: (await import("@remotion/bundler")).bundle };
  if (browser && Date.now() - lastUse > BROWSER_IDLE_MS) await closeBrowser();
  if (!browser) browser = await R.openBrowser("chrome", { chromiumOptions, ...(CHROME ? { browserExecutable: CHROME } : {}) });
  lastUse = Date.now();
  const s = Math.max(newest("src"), newest("public"));
  if (s !== stamp || !serveUrl || !fs.existsSync(path.join(serveUrl, "index.html"))) {
    if (serveUrl) fs.rmSync(serveUrl, { recursive: true, force: true }); // every bundle is a full copy of public/
    serveUrl = await R.bundle({ entryPoint: path.resolve("src/index.ts"), publicDir: path.resolve("public") });
    stamp = s;
    say("bundled");
  }
  const common = { serveUrl, chromiumOptions, puppeteerInstance: browser };
  const composition = await R.selectComposition({ ...common, id: COMP, timeoutInMilliseconds: FRAME_MS, onBrowserLog: (l) => say(`[browser ${l.type}] ${String(l.text).slice(0, 400)}`) });
  return { ...common, composition };
}

function run(cmd, args, say, cwd = ".") {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { cwd, env: { ...process.env, PYTHONUNBUFFERED: "1" } });
    const onData = (d) => String(d).split("\n").filter(Boolean).forEach(say);
    p.stdout.on("data", onData);
    p.stderr.on("data", onData);
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${path.basename(cmd)} exited ${code}`))));
  });
}

/** What the picture says is wrong with itself (engine/inside.ts), each thing once. */
function clashes(say) {
  const found = new Set();
  const onBrowserLog = (l) => { const s = String(l.text); if (s.startsWith("[clash]") && !found.has(s)) { found.add(s); say(s.slice(0, 400)); } };
  return { found, onBrowserLog };
}

async function whole(kind, scale, crf, say) {
  const base = await ready(say), { found, onBrowserLog } = clashes(say);
  const video = `tmp/${kind}_video.mp4`, out = `out/${kind}.mp4`;
  let told = 0, last = -1;
  // One tab: with two, single frames came out as a tiled grid.
  await R.renderMedia({ ...base, codec: "h264", crf, scale, pixelFormat: "yuv420p", outputLocation: video, muted: true, concurrency: 1, timeoutInMilliseconds: FRAME_MS,
    onBrowserLog, onProgress: ({ progress, renderedFrames, encodedFrames }) => {
      const n = (renderedFrames ?? 0) + (encodedFrames ?? 0);
      if (n > last) { last = n; beat = Date.now(); }
      if (Math.floor(progress * 10) > told) { told = Math.floor(progress * 10); say(`${kind} ${told * 10}%`); }
    } });
  if (!fs.existsSync("audio/mix.wav")) throw new Error("audio/mix.wav is missing: run the audio job first");
  // The picture decides the length; the sound is padded or cut to it.
  const seconds = String(base.composition.durationInFrames / base.composition.fps);
  await run("ffmpeg", ["-y", "-v", "error", "-i", video, "-i", "audio/mix.wav", "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-af", "apad", "-t", seconds, "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", out], say);
  fs.writeFileSync(`out/${kind}.clashes.txt`, [...found].join("\n"));
  say(`${kind} -> ${out} (${base.composition.durationInFrames} frames)`);
}

const KINDS = {
  async stills([frames, scale = "0.5"], id, say) {
    if (!/^\d+(,\d+)*$/.test(frames ?? "")) throw new Error("bad job line: stills <30,90,150> [scale]");
    const base = await ready(say), { onBrowserLog } = clashes(say);
    for (const frame of frames.split(",").map(Number)) {
      await R.renderStill({ ...base, frame, output: `${OUT}/${id}_${frame}.jpg`, imageFormat: "jpeg", jpegQuality: 92, scale: Number(scale), timeoutInMilliseconds: STILL_MS, onBrowserLog });
      say(`still ${frame}`);
    }
  },
  async clip([range, scale = "0.5"], id, say) {
    const m = /^(\d+)-(\d+)$/.exec(range ?? "");
    if (!m) throw new Error("bad job line: clip <from-to> [scale]");
    const base = await ready(say);
    await R.renderMedia({ ...base, codec: "h264", crf: 18, frameRange: [Number(m[1]), Number(m[2])], scale: Number(scale), outputLocation: `${OUT}/${id}.mp4`, muted: true, concurrency: 1, timeoutInMilliseconds: FRAME_MS, onProgress: () => { beat = Date.now(); } });
  },
  audio: (_, __, say) => run(PYTHON, ["film_audio.py"], say, "audio"),
  draft: (_, __, say) => whole("draft", 0.5, 20, say),
  final: ([scale = "1"], __, say) => whole("final", Number(scale), 16, say),
};

console.log("renderer ready");
let lastJob = Date.now();
for (;;) {
  beat = Date.now();
  const jobs = fs.readdirSync(JOBS).filter((f) => f.endsWith(".job")).sort();
  if (jobs.length) lastJob = Date.now();
  else if (Date.now() - lastJob > IDLE_MS) { await closeBrowser(); process.exit(0); }
  for (const file of jobs) {
    const id = file.slice(0, -4), log = [], t0 = Date.now();
    const say = (s) => { beat = Date.now(); log.push(s); console.log(`[${id}] ${s}`); };
    try {
      const [kind, ...args] = fs.readFileSync(path.join(JOBS, file), "utf8").trim().split(/\s+/);
      if (!Object.hasOwn(KINDS, kind)) throw new Error(`unknown job kind "${kind}"`);
      await KINDS[kind](args, id, say);
      say(`OK ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    } catch (e) {
      say(`FAILED ${String(e?.stack || e).slice(0, 2000)}`);
      await closeBrowser();
    }
    fs.renameSync(path.join(JOBS, file), path.join(DONE, file));
    fs.writeFileSync(path.join(DONE, `${id}.log`), `${log.join("\n")}\n`);
  }
  await new Promise((r) => setTimeout(r, POLL_MS));
}
