/**
 * The voice step's public API (the ElevenLabs voice script from the
 * master-animator skill). Body and hooks are spoken separately with one voice.
 */
export { formatForTTS, placeTags, splitLongSentence, MAX_ELLIPSES } from "./src/voice/format-for-tts";
export type { TtsPart, TtsScript, TtsWord, VoicePart, FormatOptions } from "./src/voice/format-for-tts";
export { normalizeWords, splitWords } from "./src/voice/normalize";
export { numberToWords, yearToWords, ordinalToWords } from "./src/voice/numbers";
export { PRONUNCIATIONS } from "./src/voice/pronunciations";
export { alignmentToWords, mapToApprovedWords, AlignmentMismatchError } from "./src/voice/alignment";
export type { AlignedWord, CharAlignment, Timed } from "./src/voice/alignment";
export { recommendVoice, type VoiceRecommendation } from "./src/voice/recommend";
export { synthesizeScript, verifyVoices, type SynthesizedPart } from "./src/voice/synthesize";
export { getVoiceInfo, synthesizeWithTimestamps, VOICE_SETTINGS, ElevenLabsError } from "./src/clients/elevenlabs";
export { VOICES, getVoice, type Voice } from "./voices";
export {
  VOICE_FILTERS,
  VoiceUnavailableError,
  ensureVoiceUsable,
  filterListings,
  findVoices,
  listAccountVoices,
  searchLibraryVoices,
  type VoiceListing,
  type VoicePage,
  type VoiceQuery,
  type VoiceScope,
  type VoiceSort,
} from "./src/clients/elevenlabs-library";
