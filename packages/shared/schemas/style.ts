import { z } from "zod";
import { Id, JsonValue, Timestamp } from "./db/common";

export const StyleKindSchema = z.enum(["2d", "3d"]);
export const StyleStatusSchema = z.enum(["draft", "review", "live"]);

export const StyleSchema = z.object({
  id: Id,
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(120),
  creator_id: Id.nullable(),
  kind: StyleKindSchema,
  preview_url: z.string().nullable(),
  /** Paths in the public `style-previews` bucket: sample frames shown on the style page. */
  stills: z.array(z.string()),
  status: StyleStatusSchema,
  /** Fraction 0..1, e.g. 0.3 = 30%. Server-side only (not readable from the browser). */
  revenue_share: z.number().min(0).max(1),
  /** Only ever set once the reviewer has verified the creator's proof. */
  views_claimed: z.number().int().nonnegative().nullable(),
  views_verified: z.boolean(),
  created_at: Timestamp,
  updated_at: Timestamp,
});

export const StyleVersionSchema = z.object({
  id: Id,
  style_id: Id,
  version: z.number().int().min(1),
  catalog: JsonValue,
  guide_md: z.string(),
  reference_frames: z.array(z.string()),
  created_at: Timestamp,
});

/** View `style_gallery`: what the public landing page shows. */
export const StyleSummarySchema = z.object({
  id: Id,
  slug: z.string(),
  name: z.string(),
  creator: z.string(),
  kind: StyleKindSchema,
  preview_url: z.string().nullable(),
  views_claimed: z.number().int().nonnegative().nullable(),
  views_verified: z.boolean(),
  created_at: Timestamp,
});

export type StyleKind = z.infer<typeof StyleKindSchema>;
export type Style = z.infer<typeof StyleSchema>;
export type StyleVersion = z.infer<typeof StyleVersionSchema>;
export type StyleSummary = z.infer<typeof StyleSummarySchema>;
