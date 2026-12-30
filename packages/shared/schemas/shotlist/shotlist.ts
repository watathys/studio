import { z } from "zod";
import { HookLetterSchema } from "../db/common";
import { CatalogIdSchema } from "../catalog-id";
import { PaceSchema } from "../../pace";
import { FootageSchema } from "../site-clip";
import { AdMomentSchema, AdLookSchema } from "../spec-ad";
import { WorldSchema } from "../world";
import { PartSchema } from "./parts";

/** The video format is fixed: vertical 9:16 at 30 fps. */
export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

const Seconds = z.number().min(0);
const Frames = z.number().int().positive();
const GainDb = z.number().min(-60).max(12);
/** Position on the set floor in metres: [x, z]. */
const Floor = z.tuple([z.number(), z.number()]);
const OneLine = (max: number) => z.string().trim().min(1).max(max);

export const FramingSchema = z.enum(["wide", "medium", "close", "insert"]);
export const TransitionSchema = z.enum(["cut", "whip", "match"]);
export const ShotTextKindSchema = z.enum(["title", "label", "sign"]);

export const CastMemberSchema = z.object({
  char: CatalogIdSchema,
  pose: CatalogIdSchema,
  face: CatalogIdSchema,
  /** A prop id (from the catalog) the character holds. */
  holds: CatalogIdSchema.optional(),
  at: Floor,
  /** What they are doing, in plain words. Free text for the artist; not validated. */
  action: OneLine(200).optional(),
});

const endsAfterStart = (s: { start: number; end: number }) => s.end > s.start;
const END_PROBLEM = { message: "end must be after start", path: ["end"] };

const ShotShape = z.object({
  id: OneLine(40),
  part: PartSchema,
  /** Seconds, relative to the start of `part`. */
  start: Seconds,
  end: Seconds,
  set: CatalogIdSchema,
  light: CatalogIdSchema,
  cast: z.array(CastMemberSchema),
  /** A crowd id from the catalog (background people). */
  crowd: CatalogIdSchema.optional(),
  props: z.array(z.object({ id: CatalogIdSchema, at: Floor })).optional(),
  camera: z.object({
    move: CatalogIdSchema,
    framing: FramingSchema,
    /** 0 = barely drifts, 1 = the style's strongest version of the move. */
    intensity: z.number().min(0).max(1),
  }),
  text: z.array(z.object({ kind: ShotTextKindSchema, words: OneLine(120) })).optional(),
  /** How the picture gets INTO this shot from the previous one. Ignored on a part's first shot. */
  transition: TransitionSchema.optional(),
});

/** A shot as the planner writes it. Footage is laid on afterwards, so a model is never asked for it. */
export const PlannedShotSchema = ShotShape.refine(endsAfterStart, END_PROBLEM);

export const ShotSchema = ShotShape.extend({
  /** Film of the client's website, played over this shot. */
  footage: FootageSchema.optional(),
  /** What happens in this shot of a spec ad. Only the style "spec-ad" has it, and there every shot does. */
  ad: AdMomentSchema.optional(),
  /** What is on screen, in a sentence. Only shots of a film (`film` below) have it: nothing else describes them. */
  what: OneLine(300).optional(),
}).refine(endsAfterStart, END_PROBLEM);

/** One spoken word, in seconds relative to its part. Captions use the voice's exact words. */
export const CaptionWordSchema = z
  .object({ w: z.string().min(1), s: Seconds, e: Seconds, part: PartSchema.optional() })
  .refine((c) => c.e >= c.s, { message: "e must not be before s", path: ["e"] });

export const SfxSchema = z.object({
  id: CatalogIdSchema,
  /** Seconds, relative to `part`. */
  at: Seconds,
  gainDb: GainDb,
  part: PartSchema.optional(),
});

/** Where the captions sit and how big they are, as a fraction of the frame height. Left out = the style's own. */
export const CAPTION_DEFAULTS = { size: 0.044, y: 0.704 } as const;
export const CAPTION_LIMITS = { size: { min: 0.03, max: 0.07 }, y: { min: 0.45, max: 0.85 } } as const;
export const CaptionStyleSchema = z.object({
  /** Font size. */
  size: z.number().min(CAPTION_LIMITS.size.min).max(CAPTION_LIMITS.size.max).optional(),
  /** Where the text is centred, from the top. */
  y: z.number().min(CAPTION_LIMITS.y.min).max(CAPTION_LIMITS.y.max).optional(),
});

export const ShotListSchema = z.object({
  /**
   * The slug of the style this list was planned in: its sets, characters and props only exist in that style, so the
   * renderer draws it with that style's code. Lists from before styles were recorded leave it out (Lantern Pro).
   */
  style: z.string().regex(/^[a-z0-9-]+$/).max(60).optional(),
  /** How fast this video goes, chosen for its topic. Left out = the style's own pace. */
  pace: PaceSchema.optional(),
  fps: z.literal(FPS),
  width: z.literal(WIDTH),
  height: z.literal(HEIGHT),
  /**
   * Frames each hook runs before the body, for the hooks this video has (1 to 5: A, then B...). Hooks share one
   * length H (~3 s) or each has its own measured length.
   */
  hookLength: z
    .partialRecord(HookLetterSchema, Frames)
    .refine(
      (h) => {
        const have = HookLetterSchema.options.filter((l) => h[l] !== undefined);
        return have.length > 0 && have.every((l, i) => l === HookLetterSchema.options[i]);
      },
      { message: "hookLength must list hooks A, B, C... in order, starting with A" },
    ),
  /**
   * Frame where the body begins. With per-hook lengths a variant starts the
   * shared body at its own hookLength; this is the master (longest-hook) offset.
   */
  bodyStart: z.number().int().nonnegative(),
  /** The places and objects drawn for this video alone. Their ids work wherever a catalog id does. */
  world: WorldSchema.optional(),
  /** The client's name and colours, for a spec ad. It has no voice. */
  ad: AdLookSchema.optional(),
  /** This video is a film built in code (see film.ts): its shots only say what is on screen when. Nothing can be drawn from them. */
  film: z.object({ look: z.string().regex(/^[a-z0-9-]+$/).max(60), hook: HookLetterSchema }).optional(),
  shots: z.array(ShotSchema).min(1),
  /** Times are relative to `part`; `part` defaults to "body". */
  captions: z.array(CaptionWordSchema),
  music: z.object({ trackId: CatalogIdSchema, gainDb: GainDb }),
  /** Times are relative to `part`; `part` defaults to "body". */
  sfx: z.array(SfxSchema),
  /** Set by a global note ("captions too small"). Part of every shot clip's cache key when present. */
  captionStyle: CaptionStyleSchema.optional(),
});

export type CaptionStyle = z.infer<typeof CaptionStyleSchema>;
export type Framing = z.infer<typeof FramingSchema>;
export type Transition = z.infer<typeof TransitionSchema>;
export type CastMember = z.infer<typeof CastMemberSchema>;
export type Shot = z.infer<typeof ShotSchema>;
export type CaptionWord = z.infer<typeof CaptionWordSchema>;
export type Sfx = z.infer<typeof SfxSchema>;
export type ShotList = z.infer<typeof ShotListSchema>;
