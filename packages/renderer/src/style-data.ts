// The serializable half of each first-party style (catalog, guide, kind), for registering them in the database so a
// brand can pick them and the planner can plan in them. No drawing code: safe to load outside a browser.
import { StylePackDataSchema, type StylePackData } from "@lore/shared";
import inkMill from "lore-style-ink-mill";
import { CATALOG as LANTERN_PRO_CATALOG } from "./lantern-pro/catalog";
import { GUIDE_MD as LANTERN_PRO_GUIDE } from "./lantern-pro/guide";

export type FirstPartyStyle = StylePackData & { name: string };

export const FIRST_PARTY_STYLE_DATA: readonly FirstPartyStyle[] = [
  { name: "Lantern Pro", ...StylePackDataSchema.parse({ slug: "lantern-pro", kind: "3d", catalog: LANTERN_PRO_CATALOG, guideMd: LANTERN_PRO_GUIDE, referenceFrames: [] }) },
  { name: "Ink Mill", ...StylePackDataSchema.parse({ slug: inkMill.slug, kind: inkMill.kind, catalog: inkMill.catalog, guideMd: inkMill.guideMd, referenceFrames: [] }) },
];
