import { z } from "zod";
import { CatalogIdSchema } from "./catalog-id";
import { CatalogEntrySchema } from "./stylepack";

/**
 * A video's own world: the places and objects designed for ITS script, drawn as flat shapes. It is data, never code, and
 * it travels inside the shot list, so a draft, a revision and the final render all draw the same thing. Colours are
 * roles ("wood", "accent"), which every style turns into its own paint.
 *
 * The plate is 1080 wide and 1920 tall, y pointing down. The wall meets the floor at y = 1290. A standing adult is about
 * 650 tall with the feet at y = 1400.
 */
export const COLOR_ROLES = [
  "wall", "wall2", "trim", "floor", "floor2", "rug", "wood", "woodD", "metal", "metalD", "dark", "white", "paper",
  "accent", "accentD", "accent2", "accent2D", "accent3", "accent3D", "glass", "glow", "leaf", "leafD", "pot",
  "sky", "cloud", "sun", "hill", "hill2", "grass", "road", "build", "build2", "build3", "board", "boardEdge", "cash", "gold",
] as const;
export const ColorRoleSchema = z.enum(COLOR_ROLES);

const Coord = z.number().min(-700).max(2600);
const Size = z.number().positive().max(2600);
const Point = z.tuple([Coord, Coord]);
const common = {
  /** no outline: for marks, stripes and shadows inside a bigger shape */
  plain: z.boolean().optional(),
  /** gives off light: a screen, a bulb */
  lit: z.boolean().optional(),
  /** draw it `n` times, each `dx`, `dy` further: shelves, tiles, chairs, windows */
  n: z.number().int().min(2).max(40).optional(),
  dx: z.number().min(-1200).max(1200).optional(),
  dy: z.number().min(-1200).max(1200).optional(),
};
const PLAIN = [
  z.object({ k: z.literal("box"), x: Coord, y: Coord, w: Size, h: Size, /** corner radius */ r: z.number().min(0).max(400).optional(), c: ColorRoleSchema, ...common }),
  /** `x`, `y` is the middle */
  z.object({ k: z.literal("oval"), x: Coord, y: Coord, rx: Size, ry: Size, c: ColorRoleSchema, ...common }),
  /** `soft`: a smooth curve through the points */
  z.object({ k: z.literal("poly"), p: z.array(Point).min(3).max(32), soft: z.boolean().optional(), c: ColorRoleSchema, ...common }),
  z.object({ k: z.literal("line"), p: z.array(Point).min(2).max(16), w: z.number().min(2).max(120), c: ColorRoleSchema, ...common }),
] as const;
/** What is drawn from plain shapes only: the things a person has on. */
export const PlainShapeSchema = z.discriminatedUnion("k", PLAIN);
export const WorldShapeSchema = z.discriminatedUnion("k", [
  ...PLAIN,
  /** an object of this world, standing at `x`, `y`, `s` times its size */
  z.object({ k: z.literal("use"), id: CatalogIdSchema, x: Coord, y: Coord, s: z.number().min(0.2).max(4).optional(), flip: z.boolean().optional(), n: common.n, dx: common.dx, dy: common.dy }),
]);

export const WorldObjectSchema = CatalogEntrySchema.extend({
  /** held in a hand (the hand is at 0, 0), or standing on something (its ground point is 0, 0). y is negative upwards. */
  kind: z.enum(["held", "placed"]),
  shapes: z.array(WorldShapeSchema).min(2).max(60),
});

export const OUTFITS = ["tshirt", "shirt", "suit", "lab_coat", "jacket", "dress", "vest", "apron"] as const;
export const HATS = ["cap", "hardhat", "beanie", "chef"] as const;
/**
 * What makes somebody a character no style has: a caveman's beard and furs, a knight's helmet. Drawn on the style's own
 * people, so they act like everybody else. `head`: (0, 0) is the middle of the face and the head is 200 wide, from
 * x = -100 to 100, its top at y = -125 and the chin at y = 115. `body`: (0, 0) is the base of the neck, the shoulders are
 * at x = -100 and 100 and the hips at y = 200. `back` is measured like `body` and hangs behind them. y is negative upwards.
 */
export const WEAR_ON = ["head", "body", "back"] as const;
export const WornSchema = z.object({ on: z.enum(WEAR_ON), shapes: z.array(PlainShapeSchema).min(1).max(24) });

/** One of the style's own people, dressed and drawn over into who this video needs. */
export const WorldPersonSchema = CatalogEntrySchema.extend({
  /** the catalog character whose face, hair and build they have */
  like: CatalogIdSchema,
  outfit: z.enum(OUTFITS),
  color: ColorRoleSchema,
  /** none = bare head */
  hat: z.enum(HATS).optional(),
  hatColor: ColorRoleSchema.optional(),
  /** drawn on top of all that, when clothes alone do not make this person */
  wear: z.array(WornSchema).max(3).optional(),
});

/** Big planes: only colours that stay quiet in every style (a white floor glares in the ones that glow). */
const WallSchema = z.enum(["wall", "wall2", "wood", "woodD", "dark"]);
const GroundSchema = z.enum(["floor", "floor2", "wood", "woodD", "rug", "grass", "road"]);

const Rect = z.object({ x: Coord, y: Coord, w: Size, h: Size });
export const WorldPlaceSchema = CatalogEntrySchema.extend({
  outdoor: z.boolean(),
  /** stand: in the open. sit: at a desk or table. behind: standing behind a counter or bench. lie: the first person is in a bed. */
  people: z.enum(["stand", "sit", "behind", "lie"]),
  wall: WallSchema,
  floor: GroundSchema,
  /** the desk, table or counter the system draws for `sit` and `behind` */
  desk: z.object({ top: ColorRoleSchema, front: ColorRoleSchema }).optional(),
  /** where a shot's sign is written */
  board: Rect.optional(),
  /** the system draws the frame and the sky */
  windows: z.array(Rect).max(3).optional(),
  /** where light comes from after dark */
  lamps: z.array(z.object({ x: Coord, y: Coord })).max(4).optional(),
  back: z.array(WorldShapeSchema).min(3).max(120),
  mid: z.array(WorldShapeSchema).max(80),
  front: z.array(WorldShapeSchema).max(80),
});

export const MAX_WORLD_PLACES = 8;
export const MAX_WORLD_OBJECTS = 24;
export const MAX_WORLD_PEOPLE = 8;
export const WorldSchema = z.object({
  objects: z.array(WorldObjectSchema).max(MAX_WORLD_OBJECTS),
  people: z.array(WorldPersonSchema).max(MAX_WORLD_PEOPLE).default([]),
  places: z.array(WorldPlaceSchema).min(1).max(MAX_WORLD_PLACES),
});

export type WorldShape = z.infer<typeof WorldShapeSchema>;
export type Worn = z.infer<typeof WornSchema>;
export type WorldObject = z.infer<typeof WorldObjectSchema>;
export type WorldPerson = z.infer<typeof WorldPersonSchema>;
export type WorldPlace = z.infer<typeof WorldPlaceSchema>;
export type World = z.infer<typeof WorldSchema>;
