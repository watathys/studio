import type { QaFlag } from "@lore/shared";
import { MIX } from "@lore/shared";
import { measureStereoLufs, SILENT_LUFS } from "../sound/loudness";
import { truePeakOf } from "../sound/master";
import type { StereoClip } from "../voice/audio/ffmpeg";

/** The mix is mastered to MIX.masterLufs; the limiter can leave it a little under. */
export const LOUDNESS = { min: MIX.masterLufs - 3, max: MIX.masterLufs + 3, peak: 1 } as const;
/** The audio and the picture may differ by this much (AAC adds a few ms of padding). */
export const LENGTH_TOLERANCE_S = 0.12;
/** The first word is on frame 0: the first 150 ms must not be silent. */
const OPENING_S = 0.15;
const OPENING_MIN_RMS = 0.003;
const SAMPLE_RATE = MIX.sampleRate;

/** short_qa.py's silencedetect: below -45 dB for 0.3 s or more. A mix has music under the voice, so this is a dropout. */
const SILENCE_AMPLITUDE = 10 ** (-45 / 20);
const SILENCE_MIN_S = 0.3;

/** Runs of silence as [startS, endS]. */
export function findSilences(samples: Float32Array): [number, number][] {
  const min = Math.round(SILENCE_MIN_S * SAMPLE_RATE);
  const out: [number, number][] = [];
  let start = -1;
  for (let i = 0; i <= samples.length; i++) {
    const quiet = i < samples.length && Math.abs(samples[i]!) < SILENCE_AMPLITUDE;
    if (quiet && start < 0) start = i;
    else if (!quiet && start >= 0) {
      if (i - start >= min) out.push([start / SAMPLE_RATE, i / SAMPLE_RATE]);
      start = -1;
    }
  }
  return out;
}

/** Whole-video audio checks: loudness, clipping, silence at the start, and length against the picture. Null: no audio. */
export function checkAudio(clip: StereoClip | null, videoDurationS: number, opts: { silentOk?: boolean } = {}): QaFlag[] {
  if (!clip || clip.mid.length === 0) {
    return opts.silentOk ? [] : [{ check: "audio", message: "the video has no audio" }];
  }
  const flags: QaFlag[] = [];

  const samples = clip.mid;
  const peak = truePeakOf(clip);
  if (peak >= LOUDNESS.peak) flags.push({ check: "loudness", message: `the audio clips (peak ${peak.toFixed(3)})` });

  const lufs = measureStereoLufs(samples, clip.side);
  if (lufs <= SILENT_LUFS) flags.push({ check: "audio", message: "the audio is silent" });
  else if (lufs < LOUDNESS.min || lufs > LOUDNESS.max) {
    flags.push({ check: "loudness", message: `loudness is ${lufs.toFixed(1)} LUFS, expected ${LOUDNESS.min} to ${LOUDNESS.max}` });
  }

  const head = samples.subarray(0, Math.round(OPENING_S * SAMPLE_RATE));
  let sq = 0;
  for (const s of head) sq += s * s;
  if (head.length && Math.sqrt(sq / head.length) < OPENING_MIN_RMS) {
    flags.push({ check: "audio", message: "the first 150 ms are silent: the first word must start on frame 0" });
  }

  const silences = findSilences(samples);
  if (silences.length) {
    const shown = silences.slice(0, 3).map(([a, b]) => `${a.toFixed(2)}-${b.toFixed(2)} s`).join(", ");
    flags.push({ check: "audio", message: `${silences.length} silent gap(s) of 0.3 s or more (below -45 dB): ${shown}` });
  }

  const audioS = samples.length / SAMPLE_RATE;
  if (Math.abs(audioS - videoDurationS) > LENGTH_TOLERANCE_S) {
    flags.push({ check: "audio", message: `the audio is ${audioS.toFixed(2)} s but the picture is ${videoDurationS.toFixed(2)} s` });
  }
  return flags;
}
