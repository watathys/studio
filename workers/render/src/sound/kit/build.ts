import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { downloadCc0Sound, getCc0Sound } from "@lore/ai";
import { SoundKitSchema, type KitMusic, type KitSfx, type SoundKit } from "@lore/shared";
import { SAMPLE_RATE } from "../../voice/audio/constants";
import { decodeToStereo48k, encodeStereoWav16, type StereoClip } from "../../voice/audio/ffmpeg";
import { closeSeam } from "../music-bed";
import type { Manifest } from "../seed-parse";
import { checkFiles, KIT_DIR, listen, makeWithEarshot, makeWithSfxwright, OUT_DIR, tidy } from "./tools";

const BEATS_PER_BAR = 4;
/** A loop's file may miss a whole number of bars by this much (an MP3 adds a few hundredths of padding). */
const BAR_SLACK_S = 0.08;

export async function readKit(): Promise<SoundKit> {
  return SoundKitSchema.parse(JSON.parse(await readFile(join(KIT_DIR, "kit.json"), "utf8")));
}

/** The length in samples of the whole bars in a loop, or null when the file is not a whole number of bars. */
export function wholeBars(samples: number, bpm: number): number | null {
  const bar = (BEATS_PER_BAR * 60 * SAMPLE_RATE) / bpm;
  const bars = Math.round(samples / bar);
  const length = Math.round(bars * bar);
  return bars >= 1 && length <= samples && samples - length <= BAR_SLACK_S * SAMPLE_RATE ? length : null;
}

/** The join of a loop is blended over this long, with what the file plays after the cut. */
const JOIN_S = 0.01;

/** The first `length` samples as a loop: no click where it starts over, and no DC offset. */
export function cleanLoop({ mid, side }: StereoClip, length: number): StereoClip {
  const seam = Math.min(mid.length - length, Math.round(JOIN_S * SAMPLE_RATE));
  const clean = (x: Float32Array) => {
    const loop = closeSeam(x, length, seam);
    const offset = loop.reduce((sum, v) => sum + v, 0) / length;
    return loop.map((v) => v - offset);
  };
  return { mid: clean(mid), side: clean(side) };
}

/** A cut recording fades out over this long, so it does not sound cut. */
const CUT_FADE_S = 0.25;

/** The first `seconds` of a clip, faded out at the end. A shorter clip stays as it is. */
export function shorten(clip: StereoClip, seconds: number): StereoClip {
  const length = Math.round(seconds * SAMPLE_RATE);
  if (clip.mid.length <= length) return clip;
  const fade = Math.round(CUT_FADE_S * SAMPLE_RATE);
  const cut = (x: Float32Array) => x.slice(0, length).map((v, i) => v * Math.min(1, (length - 1 - i) / fade));
  return { mid: cut(clip.mid), side: cut(clip.side) };
}

/** The left channel in the centre, for a recording whose two channels cancel out on a phone speaker. */
export const oneChannel = ({ mid, side }: StereoClip): StereoClip => ({ mid: mid.map((m, i) => m + side[i]!), side: new Float32Array(mid.length) });

/** Makes or fetches one sound as a WAV. Returns the `source` line that goes into the library. */
async function make(entry: KitSfx | KitMusic, out: string, token: string | undefined): Promise<string> {
  const [tool, what] = entry.from.split(":") as [string, string];
  switch (tool) {
    case "earshot":
      await makeWithEarshot(entry, what, out);
      return `earshot ${what} (free for any use, no credit needed)`;
    case "sfxwright":
      await makeWithSfxwright(entry, what, out);
      return `sfxwright ${what} (synthesized, free for any use)`;
    case "openverse": {
      const sound = await getCc0Sound(what, token ? { token } : {});
      const heard = await decodeToStereo48k(await downloadCc0Sound(sound));
      const clip = entry.mono ? oneChannel(heard) : heard;
      const isMusic = "bpm" in entry;
      if (isMusic) {
        const length = wholeBars(clip.mid.length, entry.bpm);
        if (length === null) throw new Error(`${entry.id}: the file is not a whole number of bars at ${entry.bpm} bpm, so it would not loop`);
        await writeFile(out, encodeStereoWav16(cleanLoop(clip, length)));
      } else {
        const raw = `${out}.raw.wav`;
        await writeFile(raw, encodeStereoWav16(clip));
        await tidy(raw, out);
        if (entry.dur) await writeFile(out, encodeStereoWav16(shorten(await decodeToStereo48k(out), entry.dur)));
        await Promise.all([raw, `${out}.sfx.json`].map((f) => rm(f, { force: true })));
      }
      return sound.page;
    }
    default:
      throw new Error(`${entry.id}: unknown tool "${tool}"`);
  }
}

/** Most of the time goes on downloads and one-core tools, so a few run side by side. */
const AT_ONCE = 4;

async function inPool<T>(items: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  const worker = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
}

export type Report = { id: string; file: string; flags: string[]; z: number; verdict: string; like: string[] };

/** What the manifest in `dir` already lists: nothing after a full build's clean start. */
async function listedIn(dir: string): Promise<NonNullable<Manifest["files"]>> {
  const path = join(dir, "manifest.json");
  return existsSync(path) ? ((JSON.parse(await readFile(path, "utf8")) as Manifest).files ?? {}) : {};
}

async function buildSfx(entries: readonly KitSfx[], dir: string, token: string | undefined): Promise<Report[]> {
  const files = await listedIn(dir);
  await inPool(entries, async (entry) => {
    const file = `${entry.id}.wav`;
    const source = await make(entry, join(dir, file), token);
    files[file] = { name: entry.name, tags: entry.tags, license: entry.from.startsWith("openverse:") ? "cc0" : "licensed", source };
    console.log(`  ${entry.id}  ${entry.from}`);
  });
  await writeFile(join(dir, "manifest.json"), JSON.stringify({ files } satisfies Manifest, null, 2));

  const paths = entries.map((e) => join(dir, `${e.id}.wav`));
  const [checks, heard] = await Promise.all([checkFiles(paths), listen(entries.map((e, i) => ({ path: paths[i]!, text: e.name })))]);
  return entries.map((e, i) => {
    const ear = heard.find((h) => h.path === paths[i]);
    if (!ear) throw new Error(`${e.id}: the listening model gave no answer`);
    return { id: e.id, file: paths[i]!, flags: checks.find((c) => basename(c.file) === `${e.id}.wav`)?.flags ?? [], z: ear.z, verdict: ear.verdict, like: ear.like };
  });
}

async function buildMusic(entries: readonly KitMusic[], dir: string, token: string | undefined): Promise<void> {
  const files = await listedIn(dir);
  await inPool(entries, async (entry) => {
    const file = `${entry.id}.wav`;
    await make(entry, join(dir, file), token);
    files[file] = { mood: entry.mood, bpm: entry.bpm, loopable: true };
    console.log(`  ${entry.id}  ${entry.from}`);
  });
  await writeFile(join(dir, "manifest.json"), JSON.stringify({ files } satisfies Manifest, null, 2));
}

/** Makes every sound in the kit list (or only `ids`) into OUT_DIR, checked and heard, ready for `sound:seed`. An Openverse token raises its limits. */
export async function buildKit(kit: SoundKit, ids: readonly string[] = [], token?: string): Promise<Report[]> {
  const wanted = <T extends { id: string }>(all: readonly T[]) => (ids.length ? all.filter((e) => ids.includes(e.id)) : all);
  const unknown = ids.filter((id) => ![...kit.sfx, ...kit.music].some((e) => e.id === id));
  if (unknown.length) throw new Error(`not in kit.json: ${unknown.join(", ")}`);

  // A full build starts clean, so a sound that left the list is not seeded again. A partial one only adds.
  if (ids.length === 0) await rm(OUT_DIR, { recursive: true, force: true });
  const dirs = { sfx: join(OUT_DIR, "sfx"), music: join(OUT_DIR, "music") };
  await Promise.all(Object.values(dirs).map((d) => mkdir(d, { recursive: true })));

  const music = wanted(kit.music);
  if (music.length) await buildMusic(music, dirs.music, token);
  const sfx = wanted(kit.sfx);
  return sfx.length ? buildSfx(sfx, dirs.sfx, token) : [];
}
