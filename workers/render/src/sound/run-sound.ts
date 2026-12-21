import {
  generateSfx,
  isLoopFormat,
  planSound,
  type ModelClient,
  type PlanSoundOptions,
  type PlanSoundResult,
  type SoundProject,
} from "@lore/ai";
import { MIX, hookLettersOf, mixFile, mixFolder, type HookLetter, type ShotList } from "@lore/shared";
import { decodeToMono48k, decodeToStereo48k, encodeStereoWav16, timeStretch, type StereoClip } from "../voice/audio/ffmpeg";
import { mixAll, type MixStats } from "./mix";
import type { TimeStretch } from "./music-bed";
import type { SoundLibrary, SoundProjectStore } from "./store";

export type SoundDeps = {
  library: SoundLibrary;
  project: SoundProjectStore;
  /** Tests pass fakes. */
  decode?: (audio: Uint8Array) => Promise<Float32Array>;
  decodeStereo?: (audio: Uint8Array) => Promise<StereoClip>;
  stretch?: TimeStretch;
};

export type MixResult = {
  version: number;
  /** Paths inside the `renders` bucket, one per hook. */
  paths: Partial<Record<HookLetter, string>>;
  stats: Partial<Record<HookLetter, MixStats>>;
};

/**
 * Mixes the finished tracks (one per hook) of one shot list version and stores them as
 * `<project>/mix/v<version>/mix_A.wav`, `mix_B.wav`... (48 kHz stereo, exact length to the frame).
 */
export async function runMix(projectId: string, version: number | undefined, deps: SoundDeps): Promise<MixResult> {
  const decode = deps.decode ?? decodeToMono48k;
  const decodeStereo = deps.decodeStereo ?? decodeToStereo48k;
  const info = await deps.project.loadInfo(projectId);
  const { version: v, list } = await deps.project.loadShotList(projectId, version);

  const wavs = await deps.project.loadVoice(projectId, list);
  const voice = {
    body: await decode(wavs.body),
    hook: {} as Partial<Record<HookLetter, Float32Array>>,
  };
  for (const l of hookLettersOf(list)) voice.hook[l] = await decode(wavs.hook[l]!);

  const [sfxRows, musicRows] = await Promise.all([deps.library.listSfx(), deps.library.listMusic()]);
  const sfx = new Map<string, Float32Array>();
  const sfxSide = new Map<string, Float32Array>();
  for (const id of new Set(list.sfx.map((s) => s.id))) {
    const row = sfxRows.find((r) => r.id === id);
    if (!row) throw new Error(`sound effect "${id}" is not in the library`);
    const clip = await decodeStereo(await deps.library.download(row.path));
    sfx.set(id, clip.mid);
    sfxSide.set(id, clip.side);
  }
  const track = musicRows.find((m) => m.id === list.music.trackId);
  if (!track) throw new Error(`music track "${list.music.trackId}" is not in the library`);
  const bed = await decodeStereo(await deps.library.download(track.path));
  const music = { track, samples: bed.mid, side: bed.side };

  const mixes = await mixAll({
    list,
    voice,
    sfx,
    sfxSide,
    music,
    loopFormat: isLoopFormat(info.format),
    stretch: deps.stretch ?? timeStretch,
  });

  const paths: Partial<Record<HookLetter, string>> = {};
  const stats: Partial<Record<HookLetter, MixStats>> = {};
  for (const l of hookLettersOf(list)) {
    const mix = mixes[l]!;
    const path = `${mixFolder(projectId, v)}/${mixFile(l)}`;
    paths[l] = path;
    await deps.project.uploadMix(path, encodeStereoWav16({ mid: mix.samples, side: mix.side }, MIX.sampleRate));
    stats[l] = mix.stats;
  }
  return { version: v, paths, stats };
}

export type SoundJobResult = { planned: PlanSoundResult; shotListVersion: number; mix: MixResult };

/**
 * The sound step for one project: plan the sound for the latest shot list (Claude Sonnet, new sounds from
 * ElevenLabs where the library has none), save it as the next shot list version, then mix one track per hook.
 */
export async function runSoundJob(
  projectId: string,
  deps: SoundDeps & { client?: ModelClient; plan?: (list: ShotList, project: SoundProject, opts: PlanSoundOptions) => Promise<PlanSoundResult> },
): Promise<SoundJobResult> {
  const info = await deps.project.loadInfo(projectId);
  const { list } = await deps.project.loadShotList(projectId);
  const [sfx, music] = await Promise.all([deps.library.listSfx(), deps.library.listMusic()]);

  const planned = await (deps.plan ?? planSound)(
    list,
    { title: info.title, idea: info.idea, format: info.format, sfx, music },
    { ...(deps.client ? { client: deps.client } : {}), generateSfx: (d) => generateSfx(d, { cache: deps.library }) },
  );
  const shotListVersion = await deps.project.saveShotList(projectId, planned.list, planned.note);
  const mix = await runMix(projectId, shotListVersion, deps);
  return { planned, shotListVersion, mix };
}
