// Crowd catalog (data half): background people drawn as toon cards. Outfits live in crowd-outfits.ts.
// Rule carried over from the engine: a crowd card is never drawn closer than 2.6 m to the camera (layout.ts).
import type { CrowdDef } from "./types";

export const CROWD_MIN_CAMERA_DIST = 2.6;

export const CROWD_DEFS: CrowdDef[] = [
  { id: "street_shoppers", kind: "street", count: 10, outfits: "shoppers", mode: "stroll", description: "Ten shoppers in everyday coats strolling along both pavements, some on phones or carrying cups." },
  { id: "street_commuters", kind: "street", count: 12, outfits: "commuters", mode: "stroll", description: "A dozen commuters in dark coats and suits walking briskly along the pavements." },
  { id: "street_tourists", kind: "street", count: 6, outfits: "tourists", mode: "stroll", description: "Six tourists in bright caps and jackets wandering along the pavements." },
  { id: "street_quiet", kind: "street", count: 3, outfits: "commuters", mode: "stroll", description: "Three people far off on the pavements: a quiet street late at night." },
  { id: "shop_queue", kind: "shop", count: 6, outfits: "shoppers", mode: "stand", description: "Six customers standing in the shop, facing the counter or shelves." },
  { id: "office_workers", kind: "office", count: 5, outfits: "office", mode: "stand", description: "Five office workers standing about in shirts and suit jackets." },
  { id: "ward_visitors", kind: "ward", count: 6, outfits: "ward", mode: "stand", description: "Six people waiting or visiting: some in coats, some in hospital whites." },
  { id: "family_gathering", kind: "home", count: 4, outfits: "family", mode: "stand", description: "Four family members standing around the room in cosy home clothes." },
  { id: "factory_workers", kind: "factory", count: 8, outfits: "workers", mode: "stand", description: "Eight factory workers in caps and light blue overalls standing along the belts." },
];

export const CROWD_BY_ID: Record<string, CrowdDef> = Object.fromEntries(CROWD_DEFS.map((c) => [c.id, c]));
