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

/** Where a library sound comes from: `earshot:<design>`, `sfxwright:<recipe>` or `openverse:<id>` (Freesound, CC0 only). */
const KitOriginSchema = z
  .string()
  .regex(/^(earshot:[a-z0-9_]+\/[a-z0-9_]+|sfxwright:[a-z]+|openverse:[0-9a-f-]{36})$/, 'use "earshot:<design>", "sfxwright:<recipe>" or "openverse:<id>"');

/** How to make it. Which ones apply depends on the tool. */
const KitOptionsSchema = z.object({
  from: KitOriginSchema,
  dur: z.number().positive().max(120).optional(),
  seed: z.number().int().min(0).optional(),
  /** earshot: how many times a person does it (footsteps, key presses). */
  events: z.number().int().min(1).max(40).optional(),
  pitch: z.string().optional(),
  voice: z.string().optional(),
  energy: z.number().min(-1).max(1).optional(),
  motion: z.number().min(-1).max(1).optional(),
  lufs: z.number().max(0).optional(),
  /** earshot: for a sound whose two channels cancel out on a phone's one speaker. */
  mono: z.boolean().optional(),
  /** sfxwright: the recipe's own parameters. */
  params: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
});

/** workers/render/sound-kit/kit.json: the sound library as a list that `pnpm sound:kit` can make again. */
export const SoundKitSchema = z.object({
  sfx: z.array(KitOptionsSchema.extend({ id: CatalogIdSchema, name: z.string().min(1).max(200), tags: z.array(z.string().min(1)) }).strict()),
  music: z.array(KitOptionsSchema.extend({ id: CatalogIdSchema, mood: z.string().min(1).max(60), bpm: z.number().int().min(40).max(240) }).strict()),
}).strict();

export type SoundKit = z.infer<typeof SoundKitSchema>;
export type KitSfx = SoundKit["sfx"][number];
export type KitMusic = SoundKit["music"][number];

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
  /** Loudness the voice is set to while balancing (one channel, BS.1770 K-weighted). */
  voiceLufs: -16,
  /** The finished stereo mix: what YouTube, Instagram and TikTok turn videos to, so they leave ours alone. */
  masterLufs: -14,
  /** The finished mix's true peak never goes above this (dBTP). Leaves room for the video's AAC encode. */
  truePeakDb: -1,
} as const;

/** Where the five finished mixes of one shot list version live inside the `renders` bucket. */
export const mixFolder = (projectId: string, version: number) => `${projectId}/mix/v${version}`;
export const mixFile = (letter: string) => `mix_${letter}.wav`;
