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
import { dbToGain, measureLufs, peakOf, scaleInPlace, SILENT_LUFS } from "./loudness";
import { buildMusicBed, type TimeStretch } from "./music-bed";

const SR = MIX.sampleRate;
export const SAMPLES_PER_FRAME = SR / FPS;

/** The finished mix never goes above this. */
export const PEAK_CEILING = 0.98;
const SFX_FADE_S = 0.005;

export type VoiceParts = { hook: Partial<Record<HookLetter, Float32Array>>; body: Float32Array };

export type MixInput = {
  letter: HookLetter;
  list: ShotList;
  /** Every part, 48 kHz mono, already levelled per sentence by the voice step. */
  voice: VoiceParts;
  /** Decoded sound effects by id. */
  sfx: ReadonlyMap<string, Float32Array>;
  music: { track: MusicTrack; samples: Float32Array };
  /** Story formats loop: no fade, the music is continuous across the loop point. */
  loopFormat: boolean;
  /** Master voice gain (dB), shared by every variant so the body sounds the same in each. */
  voiceGainDb: number;
  stretch?: TimeStretch;
};

export type MixStats = {
  frames: number;
  voiceLufs: number;
  musicLufs: number;
  musicTempo: number;
  sfxPlaced: number;
  peak: number;
};

/** Gain that sets the body voice to MIX.voiceLufs. Hooks are already levelled to the body. */
export function voiceGainDb(body: Float32Array): number {
  const lufs = measureLufs(body);
  if (lufs <= SILENT_LUFS) throw new Error("the body voice is silent");
  return MIX.voiceLufs - lufs;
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
    const edge = Math.min(1, i / fade, (clip.length - 1 - i) / fade, (into.length - 1 - t) / fade);
    into[t] = into[t]! + clip[i]! * gain * edge;
  }
}

/**
 * One finished mix (mix_A..E): voice, ducked music and sound effects, 48 kHz mono, exactly
 * `hookLength[letter] + body frames` frames long.
 *
 * - Voice: set to MIX.voiceLufs (one master gain).
 * - Music: MIX.musicLu LU under the voice (the list's `music.gainDb`: the planner keeps it in -15..-13, a user's note may move it within the outer limits),
 *   ducked -5 dB under every word, no fade in a loop format.
 * - SFX: each at its `gainDb` (-6) relative to the voice level, placed to the sample.
 */
export async function mixVariant(input: MixInput): Promise<{ samples: Float32Array; stats: MixStats }> {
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
  for (let i = 0; i < hook.length; i++) mix[i] = hook[i]! * voiceGain;
  for (let i = 0; i < voice.body.length; i++) mix[bodyAt + i] = voice.body[i]! * voiceGain;
  const voiceLufs = measureLufs(mix);

  // Music: loudness first, then the duck.
  const bed = await buildMusicBed({
    samples: input.music.samples,
    loopable: input.music.track.loopable,
    length: total,
    sr: SR,
    loopFormat: input.loopFormat,
    ...(input.stretch ? { stretch: input.stretch } : {}),
  });
  const musicLu = Math.min(MIX.musicLuCeil, Math.max(MIX.musicLuFloor, list.music.gainDb));
  const bedLufs = measureLufs(bed.samples);
  const musicLufs = MIX.voiceLufs + musicLu;
  const words: Span[] = [
    ...list.captions.filter((c) => c.part === hookPart(letter)).map((c) => ({ s: c.s, e: c.e })),
    ...list.captions.filter((c) => (c.part ?? "body") === "body").map((c) => ({ s: c.s + bodyAt / SR, e: c.e + bodyAt / SR })),
  ];
  const duck = duckEnvelope(words, total, SR, { circular: input.loopFormat });
  const musicGain = bedLufs <= SILENT_LUFS ? 0 : dbToGain(musicLufs - bedLufs);
  for (let i = 0; i < total; i++) mix[i] = mix[i]! + bed.samples[i]! * musicGain * duck[i]!;

  // Sound effects: matched to the voice level, then `gainDb` under it.
  let placed = 0;
  for (const e of list.sfx) {
    const part = e.part ?? "body";
    if (part !== "body" && part !== hookPart(letter)) continue;
    const clip = input.sfx.get(e.id);
    if (!clip) throw new Error(`sound effect "${e.id}" was not loaded`);
    const lufs = measureLufs(clip);
    if (lufs <= SILENT_LUFS) continue;
    const at = (part === "body" ? bodyAt : 0) + Math.round(e.at * SR);
    place(mix, clip, at, dbToGain(MIX.voiceLufs + e.gainDb - lufs));
    placed++;
  }

  // Safety only: one gain for the whole mix, so every balance above stays as it is.
  const peak = peakOf(mix);
  if (peak > PEAK_CEILING) scaleInPlace(mix, PEAK_CEILING / peak);

  return {
    samples: mix,
    stats: {
      frames: hookFrames + bodyFrames,
      voiceLufs,
      musicLufs,
      musicTempo: bed.tempo,
      sfxPlaced: placed,
      peak: peakOf(mix),
    },
  };
}

/** One mix per hook the video has. The voice gain comes from the body once, so the body is identical in every variant. */
export async function mixAll(
  base: Omit<MixInput, "letter" | "voiceGainDb">,
): Promise<Partial<Record<HookLetter, { samples: Float32Array; stats: MixStats }>>> {
  const gain = voiceGainDb(base.voice.body);
  const out: Partial<Record<HookLetter, { samples: Float32Array; stats: MixStats }>> = {};
  for (const letter of hookLettersOf(base.list)) out[letter] = await mixVariant({ ...base, letter, voiceGainDb: gain });
  return out;
}
