import { FPS } from "@lore/shared";

export { FPS };

/** Voice post-processing numbers (master-animator skill, Mix and voice steps). */
export const SAMPLE_RATE = 48_000;

/** Anything below this RMS (dBFS, 10 ms frames) counts as silence. */
export const SILENCE_DB = -48;
export const FRAME_S = 0.01;

/** Pauses longer than this are cut down to it. */
export const PAUSE_CAP_S = 0.22;
/** Longer beats kept before a punch line, and after a weighted ellipsis. */
export const PUNCH_BEAT_S = 0.4;
export const ELLIPSIS_BEAT_S = 0.45;
/** A sentence this short after a longer one is a punch line. */
export const PUNCH_MAX_WORDS = 4;

/** Silence kept before the first word's onset. */
export const LEAD_PREROLL_S = 0.01;
/** Silence after the last voiced sound: the hook breathes 0.4 s, the body ends 0.3 s before the loop. */
export const HOOK_TAIL_S = 0.4;
export const BODY_TAIL_S = 0.3;

/** Per-sentence leveling is clamped to this range (dB). */
export const GAIN_MIN_DB = -4;
export const GAIN_MAX_DB = 6;
export const GAIN_RAMP_S = 0.04;
export const PEAK_LIMIT = 0.98;
