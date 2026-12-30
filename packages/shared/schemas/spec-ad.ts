import { z } from "zod";
import { Id } from "./db/common";

/**
 * A spec ad: the client's product in one flowing take that never cuts and never stands still. An ad is a list of moments. An
 * element that is in two moments with the same id is the same thing: it moves, grows and changes colour from one to the
 * other. That is what makes a button open into a card, and a card shrink into a logo.
 * It is a shot list like any other video (style "spec-ad") with one moment per shot, so clips, notes and renders work.
 */
export const SPEC_AD_STYLE = "spec-ad";
/** The `trackId` of a song that is made for the video instead of taken from the library. */
export const COMPOSED_TRACK = "composed";

/** The most characters of what an ad should cover. It is an idea in a few sentences, and the designer does the rest. */
export const AD_ANGLE_MAX = 800;

const Hex = z.string().regex(/^#([0-9a-f]{6}|[0-9a-f]{8})$/i, "a colour like #14b8a6, or #14b8a680 to see through it");
const Solid = z.string().regex(/^#[0-9a-f]{6}$/i, "a colour like #14b8a6");
/** One colour, or two that run into each other. */
const Paint = z.union([Hex, z.object({ from: Hex, to: Hex, angle: z.number().min(0).max(360) })]);
export type AdPaint = z.infer<typeof Paint>;

/** A piece of the real website, cut out of one picture of a clip, or the logo. */
export const AdCutSchema = z.object({
  clip: Id,
  /** Inside SITE_CLIPS_BUCKET. */
  path: z.string().min(1).max(300),
  /** The size of the clip's picture. */
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /** Which moment of the clip, in seconds. */
  at: z.number().nonnegative(),
  /** x, y, width, height on the page */
  box: z.tuple([z.number(), z.number(), z.number().positive(), z.number().positive()]),
});
export type AdCut = z.infer<typeof AdCutSchema>;

/** The screen shows 1080 by 1920 of the stage. x and y are the middle of an element. The camera may travel far from where it starts. */
const place = {
  id: z.string().regex(/^[a-z][a-z0-9-]{0,29}$/, "small letters, numbers and dashes"),
  x: z.number().min(-6000).max(9000),
  y: z.number().min(-6000).max(9000),
  w: z.number().min(2).max(7000),
  h: z.number().min(2).max(4400),
  rotate: z.number().min(-180).max(180).optional(),
  /** How far it floats above the rest, seen when the camera is tilted. */
  lift: z.number().min(-4000).max(1500).optional(),
  opacity: z.number().min(0).max(1).optional(),
  /** What it keeps doing: "spin" goes round the middle of the card it is on (or its own), "float" and "pulse" are small. */
  idle: z.enum(["spin", "float", "pulse"]).optional(),
  /** Beats after the start of the moment at which it comes in, or starts to move. */
  wait: z.number().min(0).max(8).optional(),
  /** New in this moment, and born out of this element of the moment before. */
  from: z.string().max(30).optional(),
};
const Value = z.number().min(0).max(1);

export const AD_ICONS_MAX = 40;
export const AD_SHAPES = ["block", "pillow", "cylinder", "cone", "ball", "hoop", "shape", "phone"] as const;
export const AD_FINISHES = ["matte", "gloss", "metal", "glass", "glow"] as const;
const Path = z.string().min(4).max(4000).regex(/^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s-]+$/, "an SVG path");
const Point = z.tuple([z.number(), z.number(), z.number()]);
const Length = z.number().min(1).max(9000);
/** One piece of a solid. `at` and `turn` are seen from its middle: x to the right, y down, z towards the viewer. */
export const AdPartSchema = z.object({
  /** The same id in the next moment is the same piece: it moves and changes size on its way there. */
  id: z.string().regex(/^[a-z][a-z0-9-]{0,29}$/, "small letters, numbers and dashes"),
  shape: z.enum(AD_SHAPES),
  at: Point,
  /** Width, height, depth. */
  size: z.tuple([Length, Length, Length]),
  /** Degrees around x, y and z. */
  turn: Point.optional(),
  /** How round its corners are. */
  round: z.number().min(0).max(2000).optional(),
  /** cylinder and cone: with few sides it has flat faces. */
  sides: z.number().int().min(3).max(64).optional(),
  /** cone: how wide its top is, 0 to 1 of its foot. hoop: how much of the circle is there. */
  part: z.number().min(0).max(1).optional(),
  /** shape: an SVG path in a square of `grid` units, cut out of a slab. */
  d: Path.optional(),
  grid: z.number().min(1).max(4096).optional(),
  color: Solid,
  finish: z.enum(AD_FINISHES).optional(),
  /** Keeps turning like a wheel, in degrees a second. */
  spin: z.number().min(-720).max(720).optional(),
});
export type AdPart = z.infer<typeof AdPartSchema>;
export const AdElementSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("box"), ...place, fill: Paint, radius: z.number().min(0).max(2200), stroke: z.object({ color: Hex, width: z.number().min(1).max(24) }).optional(), shadow: Value.optional(), glow: Solid.optional(), /** Frosted glass: what is behind it shows through, blurred. */ glass: z.boolean().optional(), /** A light that runs once around its edge while it is here. */ trace: Solid.optional() }),
  z.object({ kind: z.literal("text"), ...place, text: z.string().min(1).max(160), size: z.number().min(18).max(420), weight: z.number().min(300).max(900).optional(), color: Paint, align: z.enum(["left", "center", "right"]).optional(), mono: z.boolean().optional(), /** The plain letters a product has on its buttons and in its small text, whatever the font of the ad is. */ plain: z.boolean().optional(), caps: z.boolean().optional(), /** Stays flat on the screen, whatever the camera does. */ pin: z.boolean().optional(), /** How it comes in. "count" runs a number up. */ move: z.enum(["letters", "words", "type", "fade", "count"]).optional() }),
  z.object({ kind: z.literal("icon"), ...place, name: z.string().max(AD_ICONS_MAX), color: Hex, stroke: z.number().min(1).max(4).optional(), solid: z.boolean().optional() }),
  /** A shape of its own, such as a logo: an SVG path in a square of `size` units. */
  z.object({ kind: z.literal("path"), ...place, d: Path, size: z.number().min(1).max(4096), color: Paint }),
  z.object({ kind: z.literal("image"), ...place, cut: AdCutSchema, radius: z.number().min(0).max(2200), /** Makes the page behind it see-through: a white page over something light, a black page over something dark. */ clear: z.enum(["white", "black"]).optional() }),
  /** Sound you can see: bars that dance. */
  z.object({ kind: z.literal("wave"), ...place, color: Paint, bars: z.number().int().min(5).max(200) }),
  z.object({ kind: z.literal("progress"), ...place, color: Paint, track: Hex, value: Value }),
  z.object({ kind: z.literal("ring"), ...place, color: Paint, track: Hex, value: Value, width: z.number().min(4).max(120) }),
  z.object({ kind: z.literal("bars"), ...place, color: Paint, values: z.array(Value).min(2).max(16) }),
  /** A real object under the studio light, built from pieces. w and h are its size at scale 1. */
  z.object({ kind: z.literal("solid"), ...place, parts: z.array(AdPartSchema).min(1).max(40), /** Degrees. turnX shows its top, turnY turns it to its side. */ turnX: z.number().min(-720).max(720).optional(), turnY: z.number().min(-720).max(720).optional(), scale: z.number().min(0.02).max(20).optional() }),
]);
export type AdElement = z.infer<typeof AdElementSchema>;

const CameraSchema = z.object({
  /** 1 shows the whole stage. */
  zoom: z.number().min(0.4).max(6),
  /** The point of the stage it looks at. */
  x: z.number(),
  y: z.number(),
  /** Degrees. tiltX leans the top away, tiltY turns the right side away. */
  tiltX: z.number().min(-60).max(60),
  tiltY: z.number().min(-50).max(50),
  roll: z.number().min(-30).max(30),
  /** The height that is sharp, and how fast the rest goes soft, 0 to 1. */
  focus: z.number().min(-1500).max(1500).optional(),
  blur: Value.optional(),
});
export type AdCamera = z.infer<typeof CameraSchema>;

export const AdMomentSchema = z.object({
  /** How long it takes, in beats of the music. */
  beats: z.number().int().min(1).max(12),
  /** The background, from top to bottom. */
  bg: z.tuple([Solid, Solid]),
  /** A soft light behind everything. */
  light: z.object({ color: Solid, x: z.number(), y: z.number(), size: z.number().min(200).max(3000) }).optional(),
  camera: CameraSchema.optional(),
  /** The y the solids stand on. Without it they float in front of a wall. */
  floor: z.number().min(0).max(4000).optional(),
  /** From the back to the front. */
  elements: z.array(AdElementSchema).min(1).max(40),
  /** The element that is pressed at the end of this moment. The next one comes out of it. */
  tap: z.string().max(30).optional(),
  /**
   * How it takes over from the moment before. All that does not stay is pulled into the element of that moment named here,
   * which shrinks to a point of light, and what comes "from" it opens out of that point.
   */
  melt: z.string().max(30).optional(),
});
export type AdMoment = z.infer<typeof AdMomentSchema>;

export const AD_FONTS = ["clean", "bold", "elegant", "code"] as const;
export const AD_FEELS = ["smooth", "snappy"] as const;
export const AD_MOODS = ["bounce", "drive", "chill", "heavy"] as const;
/** What is this client's own about their ad: how it moves, its letters, and its song. */
export const AdLookSchema = z.object({
  name: z.string().trim().min(1).max(40),
  font: z.enum(AD_FONTS),
  feel: z.enum(AD_FEELS),
  /** The colour of a touch on the screen. */
  touch: Solid,
  music: z.object({ mood: z.enum(AD_MOODS), bpm: z.number().int().min(84).max(140), /** Semitones from A. */ key: z.number().int().min(0).max(11) }),
});
export type AdLook = z.infer<typeof AdLookSchema>;

/** Every file a moment cuts pictures out of. */
export const adCuts = (moment: AdMoment): AdCut[] => moment.elements.flatMap((e) => (e.kind === "image" ? [e.cut] : []));
