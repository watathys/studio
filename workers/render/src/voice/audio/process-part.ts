import type { AlignedWord } from "@lore/ai";
import { firstVoicedFrame, frameLevels, frameSamples, lastVoicedFrame } from "./analyze";
import { BODY_TAIL_S, FPS, FRAME_S, HOOK_TAIL_S, LEAD_PREROLL_S } from "./constants";
import { applyCuts, planPauseCuts, remapTime, type Cut } from "./cuts";
import { levelSentences } from "./level";

export type ProcessInput = {
  samples: Float32Array;
  sr: number;
  /** Plain approved words with raw timings from the TTS model. */
  words: readonly AlignedWord[];
  kind: "body" | "hook";
  /** Loudness to level to. Hooks pass the body's median so they match it. */
  targetDb?: number;
  fps?: number;
};

export type ProcessOutput = {
  samples: Float32Array;
  words: AlignedWord[];
  durationS: number;
  frames: number;
  /** Where the voice really ends, measured from the audio (not from the last word's timing). */
  realEndS: number;
  medianDb: number;
};

/**
 * 1. Trim the lead-in so the first word starts on frame 0.
 * 2. Cap pauses at 0.22 s (longer beats stay before punch lines and after ellipses).
 * 3. Level each sentence to the median loudness (-4..+6 dB).
 * 4. Measure the real end from the audio; the part ends there + 0.4 s (hook) or + 0.3 s (body),
 *    rounded up to whole frames.
 */
export function processPart(input: ProcessInput): ProcessOutput {
  const { samples, sr, words, kind } = input;
  const fps = input.fps ?? FPS;
  const fs = frameSamples(sr);

  // 1 + 2: plan every cut on the original audio, then apply them together.
  const levels = frameLevels(samples, sr);
  const onset = firstVoicedFrame(levels);
  const leadEnd = onset < 0 ? 0 : Math.max(0, onset * fs - Math.round(LEAD_PREROLL_S * sr));
  const cuts: Cut[] = planPauseCuts(levels, sr, words).filter((c) => c.start >= leadEnd);
  if (leadEnd > 0) cuts.unshift({ start: 0, end: leadEnd });

  let audio = applyCuts(samples, cuts, sr);
  const remapped: AlignedWord[] = words.map((w) => ({
    ...w,
    s: Math.max(0, remapTime(w.s, sr, cuts)),
    e: Math.max(0, remapTime(w.e, sr, cuts)),
  }));
  // The first word is on frame 0 (the audio keeps LEAD_PREROLL_S of room before its onset, so no click).
  if (remapped[0] && onset >= 0) remapped[0].s = 0;

  // 3: level.
  const leveled = levelSentences(audio, sr, remapped, input.targetDb);
  audio = leveled.samples;

  // 4: real end, measured from the audio.
  const lastVoiced = lastVoicedFrame(frameLevels(audio, sr));
  const realEndS = Math.max(lastVoiced < 0 ? 0 : (lastVoiced + 1) * FRAME_S, remapped.at(-1)?.e ?? 0);
  const frames = Math.ceil((realEndS + (kind === "hook" ? HOOK_TAIL_S : BODY_TAIL_S)) * fps);
  const length = Math.round((frames / fps) * sr);

  const out = new Float32Array(length); // zero-padded when longer than the audio
  out.set(audio.subarray(0, Math.min(length, audio.length)));

  return {
    samples: out,
    words: remapped.map((w) => ({ ...w, e: Math.min(w.e, length / sr) })),
    durationS: length / sr,
    frames,
    realEndS,
    medianDb: leveled.medianDb,
  };
}
