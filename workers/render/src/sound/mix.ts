import {
  FPS,
  hookLettersOf,
  MIX,
  hookPart,
  type HookLetter,
  type MusicTrack,
  type ShotList,
} from "@lore/shared";
import { duckEnvelope, type Span } from "./duck";
import type { StereoClip } from "../voice/audio/ffmpeg";
import { dbToGain, loudestLufs, measureLufs, measureStereoLufs, SILENT_LUFS } from "./loudness";
import { master, masterGainDb, truePeakOf } from "./master";
import { buildMusicBed, type TimeStretch } from "./music-bed";
import { syncOffset } from "./sync";

const SR = MIX.sampleRate;
export const SAMPLES_PER_FRAME = SR / FPS;

const SFX_FADE_S = 0.005;
/**
 * An effect is levelled by its loudest 100 ms, the voice by its average. This is how far the loudest 100 ms of a
 * typical effect is above its average (the median of the sounds in the sound kit).
 */
const SFX_TOP_LU = 3.5;

export type VoiceParts = { hook: Partial<Record<HookLetter, Float32Array>>; body: Float32Array };

export type MixInput = {
  letter: HookLetter;
  list: ShotList;
  /** Every part, 48 kHz mono, already levelled per sentence by the voice step. */
  voice: VoiceParts;
  /** Decoded sound effects by id. */
  sfx: ReadonlyMap<string, Float32Array>;
  /** The stereo side of the effects that have one (see StereoClip). */
  sfxSide?: ReadonlyMap<string, Float32Array>;
  /** Without a `track` it is a song made for this video, exactly as long as it is, and is used as it is. */
  music: { track?: MusicTrack; samples: Float32Array; side?: Float32Array };
  /** Story formats loop: no fade, the music is continuous across the loop point. */
  loopFormat: boolean;
  /** Master voice gain (dB), shared by every variant so the body sounds the same in each. */
  voiceGainDb: number;
  stretch?: TimeStretch;
};

export type BalanceStats = {
  frames: number;
  voiceLufs: number;
  musicLufs: number;
  musicTempo: number;
  sfxPlaced: number;
};

export type MixStats = BalanceStats & {
  /** Integrated loudness of the stereo mix: MIX.masterLufs, or a little under when the limiter worked. */
  lufs: number;
  /** True peak, linear. */
  peak: number;
};

/** `samples` is the mono version (the mid), `side` the stereo difference. */
type MixOf<Stats> = { samples: Float32Array; side: Float32Array; stats: Stats };
export type Balance = MixOf<BalanceStats>;
export type Mix = MixOf<MixStats>;

/** Gain that sets the body voice to MIX.voiceLufs. Hooks are already levelled to the body. */
export function voiceGainDb(body: Float32Array): number {
  const lufs = measureLufs(body);
  if (lufs <= SILENT_LUFS) throw new Error("the body voice is silent");
  return MIX.voiceLufs - lufs;
}

/** A spec ad has no narrator: its music is the lead, at the level a voice would have, and gainDb moves it from there. */
const AD_MUSIC_LU = { min: -20, max: 0 } as const;

/** Silence as long as each part of a list without a voice. */
export function silentVoice(list: ShotList): VoiceParts {
  const body = list.shots.filter((s) => s.part === "body").reduce((end, s) => Math.max(end, Math.round(s.end * FPS)), 0);
  const hook = Object.fromEntries(hookLettersOf(list).map((l) => [l, new Float32Array(hookFramesOf(list, l) * SAMPLES_PER_FRAME)]));
  return { hook, body: new Float32Array(body * SAMPLES_PER_FRAME) };
}

const frames = (samples: number) => Math.ceil(samples / SAMPLES_PER_FRAME - 1e-9);

/** How many frames hook `letter` runs. Throws for a hook this video does not have. */
function hookFramesOf(list: ShotList, letter: HookLetter): number {
  const n = list.hookLength[letter];
  if (n === undefined) throw new Error(`this video has no hook ${letter}`);
  return n;
}

/** Exact length of a variant's mix, in frames: its hook, then the shared body. */
export function variantFrames(list: ShotList, letter: HookLetter, body: Float32Array): number {
  return hookFramesOf(list, letter) + frames(body.length);
}

function place(into: Float32Array, clip: Float32Array, at: number, gain: number) {
  const fade = Math.round(SFX_FADE_S * SR);
  for (let i = 0; i < clip.length; i++) {
    const t = at + i;
    if (t < 0 || t >= into.length) continue;
    const edge = Math.min(1, i / fade, (clip.length - 1 - i) / fade, t / fade, (into.length - 1 - t) / fade);
    into[t] = into[t]! + clip[i]! * gain * edge;
  }
}

/**
 * The balance of one variant (mix_A..E): voice, ducked music and sound effects, 48 kHz stereo, exactly
 * `hookLength[letter] + body frames` frames long. mixAll masters it.
 *
 * - Voice: set to MIX.voiceLufs (one master gain), in the centre.
 * - Music: MIX.musicLu LU under the voice (the list's `music.gainDb`: the planner keeps it in -15..-13, a user's note may move it within the outer limits),
 *   ducked -5 dB under every word, no fade in a loop format.
 * - SFX: each at its `gainDb` (-6) relative to the voice level, its moment (syncOffset) on `at` (within 10 ms).
 */
export async function mixVariant(input: MixInput): Promise<Balance> {
  const { letter, list, voice } = input;
  const hook = voice.hook[letter];
  if (!hook) throw new Error(`no voice for hook ${letter}`);
  const hookFrames = hookFramesOf(list, letter);
  const bodyFrames = frames(voice.body.length);
  const total = (hookFrames + bodyFrames) * SAMPLES_PER_FRAME;
  const bodyAt = hookFrames * SAMPLES_PER_FRAME;
  if (!Number.isInteger(total)) throw new Error("frame length does not fit the sample rate");
  if (hook.length > bodyAt) throw new Error(`hook ${letter} voice is longer than its ${hookFrames} frames`);

  // Voice.
  const voiceGain = dbToGain(input.voiceGainDb);
  const mix = new Float32Array(total);
  const side = new Float32Array(total);
  for (let i = 0; i < hook.length; i++) mix[i] = hook[i]! * voiceGain;
  for (let i = 0; i < voice.body.length; i++) mix[bodyAt + i] = voice.body[i]! * voiceGain;
  const voiceLufs = measureLufs(mix);

  // Music: loudness first, then the duck.
  const { track } = input.music;
  const bed = !track ? { ...input.music, tempo: 1 } : await buildMusicBed({
    samples: input.music.samples,
    ...(input.music.side ? { side: input.music.side } : {}),
    loopable: track.loopable,
    bpm: track.bpm,
    length: total,
    sr: SR,
    loopFormat: input.loopFormat,
    ...(input.stretch ? { stretch: input.stretch } : {}),
  });
  const musicLu = list.ad
    ? Math.min(AD_MUSIC_LU.max, Math.max(AD_MUSIC_LU.min, list.music.gainDb))
    : Math.min(MIX.musicLuCeil, Math.max(MIX.musicLuFloor, list.music.gainDb));
  if (bed.samples.length < total) throw new Error(`the music has ${bed.samples.length} samples, this video needs ${total}`);
  const bedLufs = measureLufs(bed.samples);
  const musicLufs = MIX.voiceLufs + musicLu;
  const words: Span[] = [
    ...list.captions.filter((c) => c.part === hookPart(letter)).map((c) => ({ s: c.s, e: c.e })),
    ...list.captions.filter((c) => (c.part ?? "body") === "body").map((c) => ({ s: c.s + bodyAt / SR, e: c.e + bodyAt / SR })),
  ];
  const duck = duckEnvelope(words, total, SR, { circular: input.loopFormat });
  const musicGain = bedLufs <= SILENT_LUFS ? 0 : dbToGain(musicLufs - bedLufs);
  for (let i = 0; i < total; i++) {
    const g = musicGain * duck[i]!;
    mix[i] = mix[i]! + bed.samples[i]! * g;
    if (bed.side) side[i] = bed.side[i]! * g;
  }

  // Sound effects: matched to the voice level, then `gainDb` under it.
  let placed = 0;
  for (const e of list.sfx) {
    const part = e.part ?? "body";
    if (part !== "body" && part !== hookPart(letter)) continue;
    const clip = input.sfx.get(e.id);
    if (!clip) throw new Error(`sound effect "${e.id}" was not loaded`);
    const loudest = loudestLufs(clip);
    if (loudest <= SILENT_LUFS) {
      console.warn(`sound effect "${e.id}" is silent in mono, so it was left out of hook ${letter}`);
      continue;
    }
    const at = (part === "body" ? bodyAt : 0) + Math.round(e.at * SR) - syncOffset(clip);
    const gain = dbToGain(MIX.voiceLufs + e.gainDb + SFX_TOP_LU - loudest);
    place(mix, clip, at, gain);
    const clipSide = input.sfxSide?.get(e.id);
    if (clipSide) place(side, clipSide, at, gain);
    placed++;
  }

  return {
    samples: mix,
    side,
    stats: {
      frames: hookFrames + bodyFrames,
      voiceLufs,
      musicLufs,
      musicTempo: bed.tempo,
      sfxPlaced: placed,
    },
  };
}

const mastered = ({ samples, side, stats }: Balance, gainDb: number, loops: boolean): Mix => {
  const clip: StereoClip = master({ mid: samples, side }, gainDb, loops);
  return {
    samples: clip.mid,
    side: clip.side,
    stats: { ...stats, lufs: measureStereoLufs(clip.mid, clip.side), peak: truePeakOf(clip) },
  };
};

/**
 * One finished mix per hook the video has. The voice gain comes from the body once and the mastering gain from the
 * first variant, so the body sounds identical in every variant.
 */
export async function mixAll(base: Omit<MixInput, "letter" | "voiceGainDb">): Promise<Partial<Record<HookLetter, Mix>>> {
  const voiceGain = base.list.ad ? 0 : voiceGainDb(base.voice.body);
  const balanced: [HookLetter, Balance][] = [];
  for (const letter of hookLettersOf(base.list)) balanced.push([letter, await mixVariant({ ...base, letter, voiceGainDb: voiceGain })]);

  const first = balanced[0]?.[1];
  if (!first) return {};
  const gainDb = masterGainDb({ mid: first.samples, side: first.side });
  return Object.fromEntries(balanced.map(([letter, mix]) => [letter, mastered(mix, gainDb, base.loopFormat)]));
}
