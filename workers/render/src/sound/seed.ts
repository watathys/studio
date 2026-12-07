import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { generateMusic, MusicUnavailableError } from "@lore/ai";
import { getSupabaseServerEnv } from "@lore/shared/env";
import { type MusicTrack, type SfxAsset } from "@lore/shared";
import { SAMPLE_RATE } from "../voice/audio/constants";
import { decodeToMono48k } from "../voice/audio/ffmpeg";
import { createServiceClient } from "../supabase";
import {
  AUDIO_FILE,
  CONTENT_TYPES,
  extOf,
  musicFromFile,
  sfxFromFile,
  slugify,
  type Manifest,
  type SeedDefaults,
} from "./seed-parse";
import { supabaseSoundLibrary, type SoundLibrary } from "./store";

const USAGE = `Sound library seed.

  pnpm sound:seed sfx <folder> --license cc0|licensed --source "pack name or URL"
      Imports every audio file in the folder as a sound effect. Tags come from the folder names and the
      file name. A manifest.json in the folder can set license, source and tags per file.

  pnpm sound:seed music <folder>
      Imports music beds named <mood>_<bpm>[_loop].wav, for example warm_92_loop.wav.
      "loop" in the name marks a bed that repeats with no seam (a whole number of bars).

  pnpm sound:seed music-ai <mood> <bpm> "<prompt>" [--seconds 30]
      Makes a bed with the ElevenLabs music API and adds it (not marked loopable).
      Says so and stops when the plan does not include that API.

  pnpm sound:seed music-check
      One 3-second request, to find out whether the ElevenLabs plan includes the music API.`;

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(full)));
    else if (AUDIO_FILE.test(e.name)) out.push(full);
  }
  return out.sort();
}

async function readManifest(dir: string): Promise<Manifest> {
  try {
    return JSON.parse(await readFile(join(dir, "manifest.json"), "utf8")) as Manifest;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw new Error(`manifest.json: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** `--name value` flags and the plain arguments, separately. */
export function parseArgs(argv: string[]): { args: string[]; flags: Record<string, string> } {
  const args: string[] = [];
  const flags: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith("--")) flags[a.slice(2)] = argv[++i] ?? "";
    else args.push(a);
  }
  return { args, flags };
}

const seconds = (samples: Float32Array) => Math.max(0.001, Math.round((samples.length / SAMPLE_RATE) * 1000) / 1000);

export async function seedSfx(library: SoundLibrary, dir: string, defaults: SeedDefaults): Promise<SfxAsset[]> {
  const manifest = await readManifest(dir);
  const files = await walk(dir);
  if (files.length === 0) throw new Error(`no audio files in ${dir}`);

  const seen = new Map<string, string>();
  const rows: SfxAsset[] = [];
  for (const file of files) {
    const rel = relative(dir, file).split(sep).join("/");
    const meta = sfxFromFile(rel, manifest, defaults);
    if (seen.has(meta.id)) throw new Error(`${rel} and ${seen.get(meta.id)} would both be called "${meta.id}". Rename one.`);
    seen.set(meta.id, rel);

    const bytes = new Uint8Array(await readFile(file));
    const row: SfxAsset = {
      id: meta.id,
      name: meta.name,
      tags: meta.tags,
      duration: seconds(await decodeToMono48k(bytes)),
      license: meta.license,
      source: meta.source,
      path: `sfx/${meta.id}.${extOf(file)}`,
    };
    await library.upload(row.path, bytes, CONTENT_TYPES[extOf(file)] ?? "application/octet-stream");
    await library.upsertSfx(row);
    rows.push(row);
    console.log(`  sfx   ${row.id}  ${row.duration}s  [${row.tags.join(", ")}]  ${row.license}`);
  }
  return rows;
}

export async function seedMusic(library: SoundLibrary, dir: string): Promise<MusicTrack[]> {
  const manifest = await readManifest(dir);
  const files = await walk(dir);
  if (files.length === 0) throw new Error(`no audio files in ${dir}`);

  const rows: MusicTrack[] = [];
  for (const file of files) {
    const rel = relative(dir, file).split(sep).join("/");
    const meta = musicFromFile(rel, manifest);
    const bytes = new Uint8Array(await readFile(file));
    await decodeToMono48k(bytes); // fails now, not at mix time, if the file is not audio
    const row: MusicTrack = { ...meta, path: `music/${meta.id}.${extOf(file)}` };
    await library.upload(row.path, bytes, CONTENT_TYPES[extOf(file)] ?? "application/octet-stream");
    await library.upsertMusic(row);
    rows.push(row);
    console.log(`  music ${row.id}  ${row.mood}  ${row.bpm} bpm  ${row.loopable ? "loopable" : "not loopable"}`);
  }
  return rows;
}

/** A bed from the ElevenLabs music API. Not marked loopable: the model does not promise a seamless loop. */
export async function addAiMusic(
  library: SoundLibrary,
  opts: { mood: string; bpm: number; prompt: string; seconds: number; synthesize?: typeof generateMusic },
): Promise<MusicTrack> {
  const prompt = `${opts.prompt}. Instrumental, ${opts.bpm} bpm, ${opts.mood} mood, steady groove, no vocals, no sudden endings.`;
  const mp3 = await (opts.synthesize ?? generateMusic)({ prompt, lengthMs: opts.seconds * 1000 });
  const hash = createHash("sha1").update(prompt).digest("hex").slice(0, 6);
  const row: MusicTrack = { id: slugify(`ai-${opts.mood}-${opts.bpm}-${hash}`, "track"), mood: opts.mood.toLowerCase(), bpm: opts.bpm, loopable: false, path: "" };
  row.path = `music/${row.id}.mp3`;
  await library.upload(row.path, mp3, "audio/mpeg");
  await library.upsertMusic(row);
  return row;
}

async function main() {
  const { args, flags } = parseArgs(process.argv.slice(2));
  const [command, ...rest] = args;
  getSupabaseServerEnv();
  const library = supabaseSoundLibrary(createServiceClient());
  const base = process.env.INIT_CWD ?? process.cwd();

  switch (command) {
    case "sfx": {
      if (!rest[0]) throw new Error(USAGE);
      const rows = await seedSfx(library, resolve(base, rest[0]), {
        ...(flags.license ? { license: flags.license } : {}),
        ...(flags.source ? { source: flags.source } : {}),
      });
      console.log(`Done: ${rows.length} sound effects.`);
      return;
    }
    case "music": {
      if (!rest[0]) throw new Error(USAGE);
      const rows = await seedMusic(library, resolve(base, rest[0]));
      console.log(`Done: ${rows.length} music tracks.`);
      return;
    }
    case "music-check": {
      try {
        const audio = await generateMusic({ prompt: "soft piano, instrumental", lengthMs: 3000 });
        console.log(`The ElevenLabs plan includes the music API (got ${audio.length} bytes back; nothing was saved).`);
      } catch (e) {
        if (!(e instanceof MusicUnavailableError)) throw e;
        console.log(e.message);
        process.exitCode = 2;
      }
      return;
    }
    case "music-ai": {
      const [mood, bpmText, ...prompt] = rest;
      if (!mood || !bpmText || prompt.length === 0) throw new Error(USAGE);
      try {
        const row = await addAiMusic(library, { mood, bpm: Number(bpmText), prompt: prompt.join(" "), seconds: Number(flags.seconds ?? 30) });
        console.log(`Added ${row.id}`);
      } catch (e) {
        if (!(e instanceof MusicUnavailableError)) throw e;
        console.log(e.message);
        process.exitCode = 2;
      }
      return;
    }
    default:
      console.log(USAGE);
      process.exitCode = command ? 1 : 0;
  }
}

// Run only when started from the command line (the tests import the functions above).
if (process.argv[1] && /seed\.ts$/.test(process.argv[1])) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
