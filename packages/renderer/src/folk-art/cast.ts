// The folk-art cast: villagers in embroidered clothes, ours from head to foot. Pure data.
import type { CastDef, FigureSpec } from "../flat/figure";

const c = (id: string, description: string, height: number, spec: FigureSpec): CastDef => ({ id, description, height, spec });
const [PALE, WARM, TAN, DEEP] = ["#f9bf88", "#e89e62", "#c07a45", "#8a4f2c"] as const;
const [COAL, CHESTNUT, STRAW, SILVER] = ["#2a1620", "#7a3418", "#e0a23c", "#f0e2cc"] as const;
export const CREAM = "#fcecca";
export const TURQ = "#1fa79e";
export const RED = "#de3a20";
export const MARI = "#f3a21f";
export const GREEN = "#3c8a45";
export const PINK = "#ef7f9b";
export const NAVY = "#234a7c";
export const PLUM = "#74305c";

export const CAST: readonly CastDef[] = [
  c("innkeeper", "A stout innkeeper with a moustache, cream shirt and embroidered turquoise waistcoat; runs a small business.", 0.98, { skin: WARM, hair: CHESTNUT, hairStyle: "side", outfit: "vest", top: TURQ, under: CREAM, legs: NAVY, moustache: true, width: 1.2, headW: 1.12 }),
  c("weaver", "A woman with a black bun in a marigold blouse and cream apron; a maker, designer or founder.", 0.97, { skin: PALE, hair: COAL, hairStyle: "bun", outfit: "shirt", top: MARI, under: CREAM, legs: PLUM, apron: CREAM }),
  c("dancer", "A woman with long auburn hair in a flowered pink dress; a customer, a client, the one the story follows.", 0.95, { skin: PALE, hair: CHESTNUT, hairStyle: "long", outfit: "dress", top: PINK, under: CREAM, legs: PALE, shoes: RED }),
  c("shepherd", "A young shepherd in a green cap, cream shirt and red scarf; the default 'you' of a story.", 1.02, { skin: TAN, hair: COAL, hairStyle: "short", hat: "flatcap", hatColor: GREEN, outfit: "shirt", top: CREAM, under: MARI, legs: GREEN, scarf: RED }),
  c("carver", "A broad bearded woodcarver in a red waistcoat with rolled cream sleeves; trades, repairs, know-how.", 1.03, { skin: TAN, hair: CHESTNUT, hairStyle: "short", outfit: "vest", top: RED, under: CREAM, legs: NAVY, beard: true, width: 1.16 }),
  c("landlord", "A big older landlord with a white moustache, long navy coat and a wide hat; bosses, money, rules.", 1.04, { skin: PALE, hair: SILVER, hairStyle: "bald", hat: "fedora", hatColor: "#3a1c34", outfit: "coat", top: NAVY, under: CREAM, legs: "#3a1c34", tie: MARI, moustache: true, width: 1.22, headW: 1.12 }),
  c("herbalist", "A woman with curly dark hair and glasses in a long green coat; a doctor, teacher or adviser.", 1, { skin: DEEP, hair: COAL, hairStyle: "curly", outfit: "coat", top: GREEN, under: CREAM, legs: PLUM, glasses: true }),
  c("baker", "A cheerful baker in a white hat and cream jacket with a red scarf; food, cafes, restaurants.", 0.99, { skin: WARM, hair: STRAW, hairStyle: "short", hat: "chef", outfit: "coat", top: CREAM, under: RED, legs: NAVY, scarf: RED, width: 1.1 }),
  c("grandmother", "A small grandmother with a white bun and glasses in a plum dress.", 0.86, { skin: PALE, hair: SILVER, hairStyle: "bun", outfit: "dress", top: PLUM, under: CREAM, legs: PALE, glasses: true, width: 1.1 }),
  c("girl", "A small girl with a straw-blond bob in a red dress.", 0.68, { skin: PALE, hair: STRAW, hairStyle: "bob", outfit: "dress", top: RED, under: CREAM, legs: PALE, shoes: NAVY, headW: 1.22, headH: 1.12 }),
];
export const CAST_BY_ID: Readonly<Record<string, CastDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

/** Background people, in quieter clothes. */
export const EXTRAS: readonly FigureSpec[] = [
  { skin: TAN, hair: COAL, hairStyle: "short", hat: "flatcap", hatColor: "#7a5238", outfit: "coat", top: "#5c6f52", legs: "#3a2a38" },
  { skin: PALE, hair: CHESTNUT, hairStyle: "bob", outfit: "dress", top: "#a85a5e", under: CREAM, legs: PALE },
  { skin: DEEP, hair: COAL, hairStyle: "curly", outfit: "shirt", top: "#b8823e", legs: "#3a2a38" },
  { skin: PALE, hair: STRAW, hairStyle: "long", outfit: "coat", top: "#3f6e76", legs: "#3a2a38" },
  { skin: WARM, hair: CHESTNUT, hairStyle: "side", outfit: "vest", top: "#6b4058", under: "#d8c3a0", legs: "#2e3c52", width: 1.12 },
];
