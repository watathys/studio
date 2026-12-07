import { z } from "zod";
import { CatalogIdSchema } from "./catalog-id";

/** Private bucket for the sound library. Files at `sfx/<file>` and `music/<file>`. Only the service role writes it. */
export const SOUND_BUCKET = "sound";

export const SfxLicenseSchema = z.enum(["cc0", "licensed", "generated"]);

/**
 * One sound effect. `id` is the catalog id Claude writes into `ShotList.sfx[].id`.
 * `path` is inside SOUND_BUCKET. `duration` is in seconds.
 */
export const SfxAssetRowSchema = z.object({
  id: CatalogIdSchema,
  name: z.string().min(1).max(200),
  tags: z.array(z.string()),
  duration: z.number().positive(),
  license: SfxLicenseSchema,
  /** Where it came from: a URL, a pack name, or "elevenlabs sound-generation". */
  source: z.string().min(1).max(500),
  path: z.string().min(1),
});

/** One music bed. `id` is what Claude writes into `ShotList.music.trackId`. */
export const MusicTrackRowSchema = z.object({
  id: CatalogIdSchema,
  mood: z.string().min(1).max(60),
  bpm: z.number().int().min(40).max(240),
  /** True when the file repeats with no seam: its length is a whole number of bars. */
  loopable: z.boolean(),
  path: z.string().min(1),
});

export type SfxLicense = z.infer<typeof SfxLicenseSchema>;
export type SfxAsset = z.infer<typeof SfxAssetRowSchema>;
export type MusicTrack = z.infer<typeof MusicTrackRowSchema>;

/** The mix numbers from the master-animator skill (Mix section). Used by planSound and the mixer. */
export const MIX = {
  sampleRate: 48_000,
  /** Music sits this many LU under the voice. The planner picks within the range. */
  musicLuMin: -15,
  musicLuMax: -13,
  musicLuDefault: -14,
  /**
   * The planner stays inside the range above. A user's note ("the music is too loud") may take it further, and
   * only that: the mixer accepts these outer limits.
   */
  musicLuFloor: -30,
  musicLuCeil: -8,
  /** Music dips this much while any word is spoken. */
  duckDb: -5,
  /** SFX level relative to the voice. */
  sfxDb: -6,
  /** A soft chord may stand in for a sting on a punch line, never louder than this. */
  chordMaxDb: -9,
  /** Loudness the voice is set to (LUFS-style, BS.1770 K-weighted). */
  voiceLufs: -16,
} as const;

/** Where the five finished mixes of one shot list version live inside the `renders` bucket. */
export const mixFolder = (projectId: string, version: number) => `${projectId}/mix/v${version}`;
export const mixFile = (letter: string) => `mix_${letter}.wav`;
