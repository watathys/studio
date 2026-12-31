// The serializable half of each first-party style (catalog, guide, kind), for registering them in the database so a
// brand can pick them and the planner can plan in them. No drawing code: safe to load outside a browser.
import { StylePackDataSchema, type StylePackData } from "@lore/shared";
import { CATALOG as LANTERN_PRO_CATALOG } from "./lantern-pro/catalog";
import { GUIDE_MD as LANTERN_PRO_GUIDE } from "./lantern-pro/guide";
import { CATALOG as EXISTENTIAL_CATALOG, GUIDE_MD as EXISTENTIAL_GUIDE } from "./existential/style";
import { CATALOG as PAPER_CUTOUT_CATALOG, GUIDE_MD as PAPER_CUTOUT_GUIDE } from "./cutout/style";
import { CATALOG as FOLK_ART_CATALOG, GUIDE_MD as FOLK_ART_GUIDE } from "./folk-art/style";
import { CATALOG as LIGHT_PAINTING_CATALOG, GUIDE_MD as LIGHT_PAINTING_GUIDE } from "./light-painting/style";
import { CATALOG as IMPASTO_CATALOG, GUIDE_MD as IMPASTO_GUIDE } from "./impasto/style";
import { CATALOG as MID_CENTURY_CATALOG, GUIDE_MD as MID_CENTURY_GUIDE } from "./midcentury/style";
import { CATALOG as RETRO_ANIME_CATALOG, GUIDE_MD as RETRO_ANIME_GUIDE } from "./anime/style";
import { CATALOG as PAPER_POP_UP_CATALOG, GUIDE_MD as PAPER_POP_UP_GUIDE } from "./paper/style";
import { CATALOG as RUBBER_HOSE_CATALOG, GUIDE_MD as RUBBER_HOSE_GUIDE } from "./rubberhose/style";
import { CATALOG as STICK_FIGURE_CATALOG, GUIDE_MD as STICK_FIGURE_GUIDE } from "./stick/style";
import { CATALOG as WATERCOLOR_CATALOG, GUIDE_MD as WATERCOLOR_GUIDE } from "./watercolor/style";
import { CATALOG as WOODBLOCK_CATALOG, GUIDE_MD as WOODBLOCK_GUIDE } from "./woodblock/style";
import { CATALOG as STYLE_SHORT_CATALOG } from "./style-short/catalog";
import { GUIDE_MD as STYLE_SHORT_GUIDE } from "./style-short/guide";

export type FirstPartyStyle = StylePackData & { name: string };

/** 3D stick figure (slug style-short) first: it is the house style for new videos. Lantern Pro stays so lists planned in it still render. */
export const FIRST_PARTY_STYLE_DATA: readonly FirstPartyStyle[] = [
  { name: "3D stick figure", ...StylePackDataSchema.parse({ slug: "style-short", kind: "3d", catalog: STYLE_SHORT_CATALOG, guideMd: STYLE_SHORT_GUIDE, referenceFrames: [] }) },
  { name: "Mid-century", ...StylePackDataSchema.parse({ slug: "mid-century", kind: "2d", catalog: MID_CENTURY_CATALOG, guideMd: MID_CENTURY_GUIDE, referenceFrames: [] }) },
  { name: "Impasto", ...StylePackDataSchema.parse({ slug: "impasto", kind: "2d", catalog: IMPASTO_CATALOG, guideMd: IMPASTO_GUIDE, referenceFrames: [] }) },
  { name: "Existential", ...StylePackDataSchema.parse({ slug: "existential", kind: "2d", catalog: EXISTENTIAL_CATALOG, guideMd: EXISTENTIAL_GUIDE, referenceFrames: [] }) },
  { name: "Rubber hose", ...StylePackDataSchema.parse({ slug: "rubber-hose", kind: "2d", catalog: RUBBER_HOSE_CATALOG, guideMd: RUBBER_HOSE_GUIDE, referenceFrames: [] }) },
  { name: "Paper pop-up", ...StylePackDataSchema.parse({ slug: "paper-pop-up", kind: "3d", catalog: PAPER_POP_UP_CATALOG, guideMd: PAPER_POP_UP_GUIDE, referenceFrames: [] }) },
  { name: "Stick figure", ...StylePackDataSchema.parse({ slug: "stick-figure", kind: "2d", catalog: STICK_FIGURE_CATALOG, guideMd: STICK_FIGURE_GUIDE, referenceFrames: [] }) },
  { name: "Retro anime", ...StylePackDataSchema.parse({ slug: "retro-anime", kind: "2d", catalog: RETRO_ANIME_CATALOG, guideMd: RETRO_ANIME_GUIDE, referenceFrames: [] }) },
  { name: "Watercolor", ...StylePackDataSchema.parse({ slug: "watercolor", kind: "2d", catalog: WATERCOLOR_CATALOG, guideMd: WATERCOLOR_GUIDE, referenceFrames: [] }) },
  { name: "Japanese woodblock", ...StylePackDataSchema.parse({ slug: "woodblock", kind: "2d", catalog: WOODBLOCK_CATALOG, guideMd: WOODBLOCK_GUIDE, referenceFrames: [] }) },
  { name: "Folk art", ...StylePackDataSchema.parse({ slug: "folk-art", kind: "2d", catalog: FOLK_ART_CATALOG, guideMd: FOLK_ART_GUIDE, referenceFrames: [] }) },
  { name: "Light painting", ...StylePackDataSchema.parse({ slug: "light-painting", kind: "2d", catalog: LIGHT_PAINTING_CATALOG, guideMd: LIGHT_PAINTING_GUIDE, referenceFrames: [] }) },
  { name: "Paper cutout", ...StylePackDataSchema.parse({ slug: "paper-cutout", kind: "2d", catalog: PAPER_CUTOUT_CATALOG, guideMd: PAPER_CUTOUT_GUIDE, referenceFrames: [] }) },
  { name: "Lantern Pro", ...StylePackDataSchema.parse({ slug: "lantern-pro", kind: "3d", catalog: LANTERN_PRO_CATALOG, guideMd: LANTERN_PRO_GUIDE, referenceFrames: [] }) },
];

/** Every style this renderer can draw: a style outside this list fails at render time, so it is never offered. */
export const DRAWABLE_STYLES: readonly string[] = FIRST_PARTY_STYLE_DATA.map((s) => s.slug);

/** Drawable, but replaced: kept so lists planned in them still render, no longer offered for new videos. */
export const RETIRED_STYLES: readonly string[] = ["lantern-pro"];

/**
 * The styles to offer from a list of gallery rows: only drawable ones, and not retired ones once something drawable
 * replaces them (until the new style is registered in the database, the retired one is still offered).
 */
export function offeredStyles<T extends { slug: string }>(rows: readonly T[]): T[] {
  const drawable = rows.filter((r) => DRAWABLE_STYLES.includes(r.slug));
  const current = drawable.filter((r) => !RETIRED_STYLES.includes(r.slug));
  return current.length ? current : drawable;
}
