import fs from "node:fs/promises";
import path from "node:path";
import { FPS, type FilmEvent } from "@lore/shared";
import { FFMPEG, probeVideo, run } from "../render/media";

/** What Atonom's browser recorded, before anything is cut: the page, with the browser's own tab bar above it. */
export type FilmLayout = { width: number; height: number; tabBar: number };
export type CutScene = { scene: string; video: string; stills: Buffer[]; width: number; height: number; seconds: number; events: FilmEvent[] };

const MIN_CLIP_S = 1;
/** Leaves the last frames of a scene out: the next page is already loading in them. */
const TAIL_S = 0.1;
const SHOWS_SOMETHING = new Set<FilmEvent["at"]>(["click", "point", "type", "scroll"]);

const isMagenta = (r: number, g: number, b: number) => r > 190 && g < 80 && b > 190;

/** The second at which the magenta marker is gone: when the recorder's clock started. The film runs before that. */
export async function findStart(film: string, { width, height, tabBar }: FilmLayout): Promise<number> {
  const { stdout } = await run(FFMPEG, ["-v", "error", "-i", film, "-vf", `fps=${FPS},crop=${width}:${height}:0:${tabBar},scale=1:1:flags=area,format=rgb24`, "-f", "rawvideo", "pipe:1"]);
  for (let i = stdout.length / 3 - 1; i >= 0; i--) {
    if (isMagenta(stdout[i * 3]!, stdout[i * 3 + 1]!, stdout[i * 3 + 2]!)) return (i + 1) / FPS;
  }
  throw new Error("the film has no start marker");
}

/** Where each scene is in the film, in seconds on the recorder's clock, with what happened in it. */
export function scenesOf(events: readonly FilmEvent[]): { scene: string; from: number; to: number; events: FilmEvent[] }[] {
  const starts = events.flatMap((e, i) => (e.at === "scene" && e.scene ? [{ scene: e.scene, i }] : []));
  return starts.flatMap(({ scene, i }, n) => {
    const next = starts[n + 1]?.i ?? events.findIndex((e) => e.at === "end");
    if (next < 0) return [];
    const mine = events.slice(i + 1, next);
    // Loading the first page is not worth watching.
    const from = (mine[0]?.at === "open" ? mine[0].ms : events[i]!.ms) / 1000;
    const to = events[next]!.ms / 1000 - TAIL_S;
    const done = mine.filter((e) => SHOWS_SOMETHING.has(e.at));
    // Everything it should have done was not there: it shows something else than was asked for.
    if (!done.length && mine.some((e) => e.at === "missed")) return [];
    if (to - from < MIN_CLIP_S) return [];
    return [{ scene, from, to, events: done.map((e) => ({ at: e.at, ms: Math.max(0, Math.round(e.ms - from * 1000)), box: e.box })) }];
  });
}

const still = async (clip: string, at: number) => (await run(FFMPEG, ["-v", "error", "-ss", at.toFixed(2), "-i", clip, "-frames:v", "1", "-vf", "scale=960:-2", "-q:v", "4", "-f", "mjpeg", "pipe:1"])).stdout;

/** Cuts the film into one clip per scene, without the browser's tab bar. */
export async function cutFilm(film: string, events: readonly FilmEvent[], layout: FilmLayout, dir: string): Promise<CutScene[]> {
  const info = await probeVideo(film);
  if (info.width !== layout.width || info.height !== layout.height + layout.tabBar) throw new Error(`the film is ${info.width}x${info.height}, not the size Atonom's browser had`);
  const start = await findStart(film, layout);
  await fs.mkdir(dir, { recursive: true });
  const out: CutScene[] = [];
  for (const s of scenesOf(events)) {
    const video = path.join(dir, `${s.scene}.mp4`);
    // Many key frames, because the renderer jumps to single frames.
    await run(FFMPEG, ["-y", "-v", "error", "-i", film, "-ss", (start + s.from).toFixed(3), "-t", (s.to - s.from).toFixed(3), "-vf", `crop=${layout.width}:${layout.height}:0:${layout.tabBar}`, "-r", String(FPS), "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-g", "15", "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart", video]);
    const seconds = (await probeVideo(video)).frames / FPS;
    if (seconds < MIN_CLIP_S) continue;
    const stills = await Promise.all([still(video, seconds / 2), still(video, Math.max(0, seconds - 0.2))]);
    out.push({ scene: s.scene, video, stills, width: layout.width, height: layout.height, seconds, events: s.events });
  }
  return out;
}
