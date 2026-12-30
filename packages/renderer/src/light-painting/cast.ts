// The light-painting cast: people drawn with threads of light, each with a colour of their own. Pure data.
import type { CastDef, FigureSpec } from "../flat/figure";

const c = (id: string, description: string, height: number, spec: FigureSpec): CastDef => ({ id, description, height, spec });
export const SKINS = ["#ffcf94", "#f5b676", "#dd9455"] as const;
const [PALE, WARM, DEEP] = SKINS;
const [UMBER, AMBER, SILVER] = ["#b4703c", "#e8a040", "#dfe9ee"] as const;
const [GOLD, CORAL, TEAL, VIOLET, BLUE, GREEN, WHITE, ROSE] = ["#ffc04a", "#ff7a52", "#3fe0cc", "#b98cff", "#64a8ff", "#8fe07a", "#eaf4f6", "#ff7fae"] as const;

export const CAST: readonly CastDef[] = [
  c("dreamer", "A young man with a swept-up fringe in a golden shirt; the default 'you' of a story.", 1.02, { skin: WARM, hair: UMBER, hairStyle: "quiff", outfit: "shirt", top: GOLD, under: WHITE, legs: BLUE }),
  c("maker", "A woman with a bun in a coral shirt; a maker, designer or founder.", 0.97, { skin: PALE, hair: UMBER, hairStyle: "bun", outfit: "shirt", top: CORAL, under: WHITE, legs: VIOLET }),
  c("keeper", "A stout shopkeeper with a moustache in a teal waistcoat and white sleeves; runs a small business.", 0.98, { skin: WARM, hair: UMBER, hairStyle: "side", outfit: "vest", top: TEAL, under: WHITE, legs: BLUE, moustache: true, width: 1.18, headW: 1.12 }),
  c("wanderer", "A woman with long amber hair in a rose dress; a customer, a client, the one the story follows.", 0.95, { skin: PALE, hair: AMBER, hairStyle: "long", outfit: "dress", top: ROSE, under: WHITE, legs: PALE, shoes: ROSE }),
  c("builder", "A broad builder in a golden hard hat and a green waistcoat; trades, repairs, know-how.", 1.03, { skin: DEEP, hair: UMBER, hairStyle: "short", hat: "hardhat", hatColor: GOLD, outfit: "vest", top: GREEN, under: WHITE, legs: BLUE, beard: true, width: 1.14 }),
  c("elder", "A tall older man with a white moustache in a violet suit; bosses, mentors, money.", 1.04, { skin: PALE, hair: SILVER, hairStyle: "bald", outfit: "suit", top: VIOLET, under: WHITE, legs: VIOLET, tie: GOLD, moustache: true, width: 1.1 }),
  c("doctor", "A woman with curly hair and glasses in a long white coat; health, science, advice.", 1, { skin: DEEP, hair: UMBER, hairStyle: "curly", outfit: "coat", top: WHITE, under: TEAL, legs: TEAL, glasses: true }),
  c("student", "A student with a ponytail in a blue tee; a young customer, somebody who learns.", 0.94, { skin: WARM, hair: UMBER, hairStyle: "pony", outfit: "tee", top: BLUE, under: WHITE, legs: TEAL }),
  c("child", "A small child with a bob in a golden dress.", 0.68, { skin: PALE, hair: AMBER, hairStyle: "bob", outfit: "dress", top: GOLD, under: WHITE, legs: PALE, shoes: CORAL, headW: 1.22, headH: 1.12 }),
];
export const CAST_BY_ID: Readonly<Record<string, CastDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

/** Background people: cool, faint outlines. */
export const EXTRAS: readonly FigureSpec[] = [
  { skin: "#7fb8c4", hair: "#4f8f9e", hairStyle: "short", outfit: "coat", top: "#4aa5ae", legs: "#3a7c8c" },
  { skin: "#7fb8c4", hair: "#4f8f9e", hairStyle: "bob", outfit: "dress", top: "#5b94c4", legs: "#7fb8c4" },
  { skin: "#7fb8c4", hair: "#4f8f9e", hairStyle: "side", hat: "fedora", hatColor: "#4f8f9e", outfit: "coat", top: "#6a86c0", legs: "#3a7c8c" },
  { skin: "#7fb8c4", hair: "#4f8f9e", hairStyle: "long", outfit: "coat", top: "#4aa59a", legs: "#3a7c8c" },
];
