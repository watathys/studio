import type { ComponentType } from "react";
import { z } from "zod";
import type { HookLetter } from "./db/common";
import { CatalogIdSchema } from "./catalog-id";
import { StyleKindSchema } from "./style";
import type { ShotList } from "./shotlist/shotlist";

/** One thing the engine can draw, plus the one line Claude reads to choose it. */
export const CatalogEntrySchema = z.object({
  id: CatalogIdSchema,
  description: z
    .string()
    .trim()
    .min(1)
    .max(240)
    .refine((d) => !/[\r\n]/.test(d), "description must be a single line"),
});
export type CatalogEntry = z.infer<typeof CatalogEntrySchema>;

const Category = z.array(CatalogEntrySchema).superRefine((entries, ctx) => {
  const seen = new Set<string>();
  entries.forEach((e, i) => {
    if (seen.has(e.id)) ctx.addIssue({ code: "custom", path: [i, "id"], message: `duplicate id "${e.id}"` });
    seen.add(e.id);
  });
});

/** Everything a style can draw. Stored as `style_versions.catalog`. */
export const StyleCatalogSchema = z.object({
  sets: Category,
  lights: Category,
  characters: Category,
  poses: Category,
  faces: Category,
  props: Category,
  crowds: Category,
  cameraMoves: Category,
});
export type StyleCatalog = z.infer<typeof StyleCatalogSchema>;
export type CatalogCategory = keyof StyleCatalog;

/** The serializable half of a StylePack: maps 1:1 to `styles` + `style_versions`. */
export const StylePackDataSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  kind: StyleKindSchema,
  catalog: StyleCatalogSchema,
  /** Style rules, injected into the planner prompt. Stored as `style_versions.guide_md`. */
  guideMd: z.string(),
  /** Storage paths of reference frames the planner and QA compare against. */
  referenceFrames: z.array(z.string()),
});
export type StylePackData = z.infer<typeof StylePackDataSchema>;

/** Props every style's Composition receives. */
export type CompositionProps = {
  shotList: ShotList;
  /** Which hook variant to render ahead of the shared body. */
  hook: HookLetter;
};

/** A style: its data plus the Remotion component that draws any valid ShotList in it. */
export interface StylePack extends StylePackData {
  Composition: ComponentType<CompositionProps>;
}
