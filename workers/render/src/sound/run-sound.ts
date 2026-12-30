import {
  generateSfx,
  isLoopFormat,
  planSound,
  type ModelClient,
  type PlanSoundOptions,
  type PlanSoundResult,
  type SoundProject,
} from "@lore/ai";
import { COMPOSED_TRACK, MIX, hookLettersOf, mixFile, mixFolder, type HookLetter, type MusicTrack, type ShotList, type WhatChanged } from "@lore/shared";
import { decodeToMono48k, decodeToStereo48k, encodeStereoWav16, timeStretch, type StereoClip } from "../voice/audio/ffmpeg";
import { mixAll, silentVoice, type MixInput, type MixStats, type VoiceParts } from "./mix";
import { songOf } from "./compose";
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

async function spokenVoice(projectId: string, list: ShotList, project: SoundProjectStore, decode: (audio: Uint8Array) => Promise<Float32Array>): Promise<VoiceParts> {
  const wavs = await project.loadVoice(projectId, list);
  const hook: VoiceParts["hook"] = {};
  for (const l of hookLettersOf(list)) hook[l] = await decode(wavs.hook[l]!);
  return { body: await decode(wavs.body), hook };
}

/** The bed of the library this video asks for. A spec ad has a song of its own. */
async function musicOf(list: ShotList, library: readonly MusicTrack[], load: (path: string) => Promise<StereoClip>): Promise<MixInput["music"]> {
  if (list.music.trackId === COMPOSED_TRACK) {
    const song = songOf(list);
    return { samples: song.mid, side: song.side };
  }
  const track = library.find((m) => m.id === list.music.trackId);
  if (!track) throw new Error(`music track "${list.music.trackId}" is not in the library`);
  const bed = await load(track.path);
  return { track, samples: bed.mid, side: bed.side };
}

/**
 * Mixes the finished tracks (one per hook) of one shot list version and stores them as
 * `<project>/mix/v<version>/mix_A.wav`, `mix_B.wav`... (48 kHz stereo, exact length to the frame).
 */
export async function runMix(projectId: string, version: number | undefined, deps: SoundDeps): Promise<MixResult> {
  const decode = deps.decode ?? decodeToMono48k;
  const decodeStereo = deps.decodeStereo ?? decodeToStereo48k;
  const info = await deps.project.loadInfo(projectId);
  const { version: v, list } = await deps.project.loadShotList(projectId, version);

  const voice = list.ad ? silentVoice(list) : await spokenVoice(projectId, list, deps.project, decode);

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
  const music = await musicOf(list, musicRows, async (path) => decodeStereo(await deps.library.download(path)));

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

/** Carried on to the version with the new sound, so running this step again keeps that sound. */
function withoutRequest({ sound_request: _done, ...changes }: WhatChanged): WhatChanged {
  return changes;
}

export type SoundJobResult = { /** Null when the sound of the version before was kept. */ planned: PlanSoundResult | null; shotListVersion: number; mix: MixResult };

/**
 * The sound step for one project: plan the sound for the latest shot list (Claude Sonnet, new sounds from
 * ElevenLabs where the library has none), save it as the next shot list version, then mix one track per hook.
 * A version made from the user's notes keeps the sound it has (they already heard it), unless a note asked for other
 * music or effects. A spec ad comes with its song and its effects already placed.
 */
export async function runSoundJob(
  projectId: string,
  deps: SoundDeps & { client?: ModelClient; plan?: (list: ShotList, project: SoundProject, opts: PlanSoundOptions) => Promise<PlanSoundResult> },
): Promise<SoundJobResult> {
  const info = await deps.project.loadInfo(projectId);
  const { version, list, changes } = await deps.project.loadShotList(projectId);
  const [sfx, music] = await Promise.all([deps.library.listSfx(), deps.library.listMusic()]);
  const request = changes?.sound_request;
  if (list.music.trackId === COMPOSED_TRACK || (changes && !request && music.some((m) => m.id === list.music.trackId))) {
    return { planned: null, shotListVersion: version, mix: await runMix(projectId, version, deps) };
  }

  const planned = await (deps.plan ?? planSound)(
    list,
    { title: info.title, idea: info.idea, format: info.format, sfx, music, ...(request ? { request } : {}) },
    { ...(deps.client ? { client: deps.client } : {}), generateSfx: (d) => generateSfx(d, { cache: deps.library }) },
  );
  const shotListVersion = await deps.project.saveShotList(projectId, planned.list, planned.note, changes ? withoutRequest(changes) : null);
  const mix = await runMix(projectId, shotListVersion, deps);
  return { planned, shotListVersion, mix };
}
