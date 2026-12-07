import { synthesizeWithTimestamps } from "../clients/elevenlabs";
import { VOICES } from "../../voices";
import { getVoiceInfo } from "../clients/elevenlabs";
import { alignmentToWords, mapToApprovedWords, type AlignedWord } from "./alignment";
import type { TtsPart, TtsScript, VoicePart } from "./format-for-tts";

export type SynthesizedPart = {
  part: VoicePart;
  /** The text that was sent, audio tags included. */
  text: string;
  /** Raw MP3 from ElevenLabs. Not yet trimmed or leveled. */
  audio: Uint8Array;
  /** Plain approved words with raw timings from the model. */
  words: AlignedWord[];
  modelId: string;
};

type Synthesize = typeof synthesizeWithTimestamps;

const CONCURRENCY = 3;

/**
 * Speaks the body and each hook separately, with the same voice and the same
 * settings, and maps the character timings onto the approved words.
 */
export async function synthesizeScript(
  tts: TtsScript,
  voiceId: string,
  opts: { synthesize?: Synthesize } = {},
): Promise<SynthesizedPart[]> {
  const synthesize = opts.synthesize ?? synthesizeWithTimestamps;
  const parts: TtsPart[] = [tts.body, ...tts.hooks];
  const results: SynthesizedPart[] = new Array(parts.length);

  let next = 0;
  const worker = async () => {
    while (next < parts.length) {
      const i = next++;
      const part = parts[i]!;
      const res = await synthesize({ voiceId, text: part.text });
      results[i] = {
        part: part.part,
        text: part.text,
        audio: res.audio,
        words: mapToApprovedWords(part, alignmentToWords(res.alignment)),
        modelId: res.modelId,
      };
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, parts.length) }, worker));
  return results;
}

/** Names of curated voices ElevenLabs does not know. Run after editing voices.ts. */
export async function verifyVoices(): Promise<string[]> {
  const info = await getVoiceInfo(VOICES.map((v) => v.id));
  return VOICES.filter((v) => !info[v.id]?.ok).map((v) => v.name);
}
