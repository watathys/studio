// The sound layer's public API: sound effects, music and the sound planner.
export { generateSoundEffect, generateMusic, MusicUnavailableError } from "./src/clients/elevenlabs-sound";
export { generateSfx, generatedId, normalizeDescription, GENERATED_SOURCE, type SfxCache, type GenerateSfxDeps } from "./src/sound/generate-sfx";
export { planSound, checkSound, isLoopFormat, type SoundProject, type PlanSoundOptions, type PlanSoundResult } from "./src/sound/plan-sound";
export { punchLineWindows, type PunchWindow } from "./src/sound/punch-lines";
export { SOUND_RULES } from "./src/sound/rules";
export { findCc0Sounds, getCc0Sound, downloadCc0Sound, openverseToken, OpenverseError, type Cc0Sound } from "./src/clients/openverse";
