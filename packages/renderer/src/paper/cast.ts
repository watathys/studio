// The paper cast: people cut from bright craft paper, with big round heads. Pure data.
import type { CastDef, FigureSpec } from "../flat/figure";

const c = (id: string, description: string, height: number, spec: FigureSpec): CastDef => ({ id, description, height, spec });
const [PEACH, TAN, BROWN, DEEP] = ["#ffd2b0", "#e8a878", "#a86c46", "#74482f"] as const;

export const CAST: readonly CastDef[] = [
  c("explorer", "A cheerful young woman with an orange ponytail, a yellow coat and a teal scarf; the default 'you' of a story.", 0.96, { skin: PEACH, hair: "#f07a2c", hairStyle: "pony", outfit: "coat", top: "#ffc93c", under: "#fff6e0", legs: "#2c6e8f", shoes: "#e5484d", scarf: "#19a7a0" }),
  c("inventor", "A young man with curly black hair, round glasses and a purple shirt; a founder, maker or developer.", 1, { skin: BROWN, hair: "#2b2233", hairStyle: "curly", outfit: "shirt", top: "#7a5bd0", under: "#fff6e0", legs: "#33415c", glasses: true }),
  c("shopkeeper", "A round shopkeeper with a grey moustache, a sky-blue shirt and a pink apron; runs a small business.", 0.98, { skin: PEACH, hair: "#8c93a3", hairStyle: "side", outfit: "shirt", top: "#4fb3e8", under: "#fff6e0", legs: "#3f4a6b", apron: "#ff8fa3", moustache: true, width: 1.22, headW: 1.12 }),
  c("neighbour", "A woman with a dark bob in a red dress with a white belt; a customer, a client.", 0.96, { skin: TAN, hair: "#3a2430", hairStyle: "bob", outfit: "dress", top: "#e5484d", under: "#fff6e0", legs: TAN, shoes: "#2c6e8f" }),
  c("builder", "A builder with a beard, an orange hard hat and a green vest; trades, repairs, delivery.", 1.02, { skin: DEEP, hair: "#231a22", hairStyle: "short", hat: "hardhat", hatColor: "#ff8c32", outfit: "vest", top: "#3fb56f", under: "#fff6e0", legs: "#33415c", beard: true, width: 1.12 }),
  c("mayor", "A tall bald man in a navy suit with a yellow tie; a boss, a banker, rules.", 1.05, { skin: PEACH, hair: "#e9e4dc", hairStyle: "bald", hat: "fedora", hatColor: "#33415c", outfit: "suit", top: "#3f5fa8", under: "#ffffff", legs: "#33415c", tie: "#ffc93c", moustache: true, width: 1.16 }),
  c("teacher", "A woman with a black bun in a teal suit; an expert, teacher or accountant.", 0.99, { skin: DEEP, hair: "#231a22", hairStyle: "bun", outfit: "suit", top: "#19a7a0", under: "#fff6e0", legs: "#1f6f75", glasses: true }),
  c("doctor", "A doctor in a long white coat over a pink collar with short dark hair.", 1, { skin: TAN, hair: "#4a2c22", hairStyle: "short", outfit: "coat", top: "#ffffff", under: "#ff8fa3", legs: "#4fb3e8" }),
  c("baker", "A baker in a tall white hat, a cream jacket and a red scarf; food, cafes.", 0.98, { skin: BROWN, hair: "#2b2233", hairStyle: "short", hat: "chef", outfit: "coat", top: "#fff6e0", under: "#ffffff", legs: "#8a5a3c", scarf: "#e5484d", width: 1.1 }),
  c("kid", "A little kid in a green cap and a yellow tee.", 0.67, { skin: BROWN, hair: "#2b2233", hairStyle: "short", hat: "cap", hatColor: "#3fb56f", outfit: "tee", top: "#ffc93c", under: "#fff6e0", legs: "#e5484d", headW: 1.18, headH: 1.08 }),
];
export const CAST_BY_ID: Readonly<Record<string, CastDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

/** Background people, in quieter paper. */
export const EXTRAS: readonly FigureSpec[] = [
  { skin: TAN, hair: "#4a2c22", hairStyle: "long", outfit: "dress", top: "#b9a6e6", legs: TAN },
  { skin: PEACH, hair: "#8c5a3c", hairStyle: "side", outfit: "shirt", top: "#9ad6c4", legs: "#6d7a99" },
  { skin: DEEP, hair: "#231a22", hairStyle: "curly", outfit: "coat", top: "#ffbf8a", legs: "#6d7a99" },
  { skin: PEACH, hair: "#e8c06a", hairStyle: "bob", outfit: "tee", top: "#f7a8b8", legs: "#6d7a99" },
  { skin: BROWN, hair: "#231a22", hairStyle: "short", hat: "beanie", hatColor: "#8fc7ea", outfit: "coat", top: "#a9c98a", legs: "#6d7a99" },
  { skin: TAN, hair: "#231a22", hairStyle: "pony", outfit: "shirt", top: "#ffe08a", legs: "#6d7a99" },
];
