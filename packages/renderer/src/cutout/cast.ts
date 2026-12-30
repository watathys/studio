// The paper cutout cast: people clipped from the pages of an old picture magazine. Ours, invented. Pure data.
import type { CastDef, FigureSpec } from "../flat/figure";

const c = (id: string, description: string, height: number, spec: FigureSpec): CastDef => ({ id, description, height, spec });
const [PALE, WARM, TAN, DEEP] = ["#eec3a0", "#dba57c", "#b57c52", "#7d5138"] as const;
const [COAL, UMBER, COPPER, SILVER] = ["#29221f", "#5a3b29", "#a4552e", "#ded8cc"] as const;
const [WHITE, CREAM, ORANGE, MUSTARD, BLUE, NAVY, SLATE, OLIVE, BRICK, TEAL] =
  ["#f6f1e6", "#e9dfc8", "#f0692a", "#dba437", "#4d86bd", "#2c3e58", "#4a4c52", "#7c8052", "#b2432f", "#3f7f7b"] as const;

export const CAST: readonly CastDef[] = [
  c("editor", "A film editor in a white shirt with rolled sleeves, dark trousers and an orange tie; the default 'you', a maker or founder.", 1.03, { skin: WARM, hair: COAL, hairStyle: "side", outfit: "shirt", top: WHITE, under: CREAM, legs: SLATE, tie: ORANGE }),
  c("reporter", "A sharp woman with a copper bob in a mustard suit; asks questions, explains, digs for the facts.", 0.98, { skin: PALE, hair: COPPER, hairStyle: "bob", outfit: "suit", top: MUSTARD, under: WHITE, legs: UMBER }),
  c("shopkeeper", "A stout shopkeeper with a moustache, blue shirt and cream apron; runs a small business.", 0.98, { skin: PALE, hair: UMBER, hairStyle: "side", outfit: "shirt", top: BLUE, under: WHITE, legs: SLATE, apron: CREAM, moustache: true, width: 1.2, headW: 1.12 }),
  c("neighbour", "A woman with pinned-up dark hair in an orange dress; a customer, a client, a mum.", 0.95, { skin: TAN, hair: COAL, hairStyle: "bun", outfit: "dress", top: ORANGE, under: CREAM, legs: TAN, shoes: NAVY }),
  c("engineer", "A broad engineer in a mustard hard hat and brick-red vest; trades, repairs, delivery, know-how.", 1.03, { skin: DEEP, hair: COAL, hairStyle: "short", hat: "hardhat", hatColor: MUSTARD, outfit: "vest", top: BRICK, under: CREAM, legs: NAVY, beard: true, width: 1.12 }),
  c("chairman", "A big older chairman, bald with a white moustache, navy suit and mustard tie; bosses, money, rules.", 1.04, { skin: PALE, hair: SILVER, hairStyle: "bald", outfit: "suit", top: NAVY, under: WHITE, legs: NAVY, tie: MUSTARD, moustache: true, width: 1.25, headW: 1.14 }),
  c("scientist", "A woman with curly dark hair and glasses in a long white coat over teal; doctors, labs, studies, proof.", 0.99, { skin: DEEP, hair: COAL, hairStyle: "curly", outfit: "coat", top: WHITE, under: TEAL, legs: SLATE, glasses: true }),
  c("clerk", "A thin clerk with glasses, grey suit and brick tie; offices, forms, numbers.", 1.05, { skin: TAN, hair: UMBER, hairStyle: "short", outfit: "suit", top: "#8b8f92", under: WHITE, legs: SLATE, tie: BRICK, glasses: true, width: 0.9, headW: 0.92 }),
  c("cook", "A cook in a white hat and jacket with an orange scarf; food, cafes, restaurants.", 1, { skin: WARM, hair: COAL, hairStyle: "short", hat: "chef", outfit: "coat", top: WHITE, under: CREAM, legs: SLATE, scarf: ORANGE, width: 1.08 }),
  c("student", "A student with a ponytail, olive tee and blue trousers; a young customer or new hire.", 0.93, { skin: WARM, hair: UMBER, hairStyle: "pony", outfit: "tee", top: OLIVE, under: CREAM, legs: BLUE, width: 0.92 }),
  c("grandmother", "A small grandmother with a white bun and glasses in a teal dress.", 0.86, { skin: PALE, hair: SILVER, hairStyle: "bun", outfit: "dress", top: TEAL, under: WHITE, legs: PALE, glasses: true, width: 1.1 }),
  c("kid", "A small kid in a brick-red cap and a mustard tee.", 0.68, { skin: TAN, hair: COAL, hairStyle: "short", hat: "cap", hatColor: BRICK, outfit: "tee", top: MUSTARD, under: CREAM, legs: BLUE, width: 1.05, headW: 1.22, headH: 1.12 }),
];
export const CAST_BY_ID: Readonly<Record<string, CastDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

/** Background people. They are printed in black and white, so only their shapes matter. */
export const EXTRAS: readonly FigureSpec[] = [
  { skin: PALE, hair: COAL, hairStyle: "short", hat: "fedora", hatColor: SLATE, outfit: "coat", top: SLATE, legs: COAL },
  { skin: TAN, hair: UMBER, hairStyle: "bob", outfit: "dress", top: CREAM, under: WHITE, legs: TAN },
  { skin: DEEP, hair: COAL, hairStyle: "curly", outfit: "shirt", top: WHITE, legs: SLATE },
  { skin: PALE, hair: COPPER, hairStyle: "long", outfit: "coat", top: BLUE, legs: SLATE },
  { skin: WARM, hair: COAL, hairStyle: "side", outfit: "suit", top: NAVY, under: WHITE, legs: NAVY, tie: CREAM },
];
