// The 80s anime cast: our own people, with big eyes and bigger hair. Pure data.
import type { CastDef, FigureSpec } from "../flat/figure";

const c = (id: string, description: string, height: number, spec: FigureSpec): CastDef => ({ id, description, height, spec });
const [FAIR, WARM, BROWN, DEEP] = ["#ffdcc6", "#f3bf98", "#bb7f58", "#85533a"] as const;

export const CAST: readonly CastDef[] = [
  c("hero", "A young man with spiky navy hair in a red bomber jacket and jeans; the default 'you' of a story.", 1.02, { skin: FAIR, hair: "#2c3f8f", hairStyle: "quiff", outfit: "coat", top: "#e63950", under: "#ffffff", legs: "#3d5a98", shoes: "#ffffff", eyes: "#2f7fd6", width: 1.04 }),
  c("pilot", "A woman with long teal hair in a yellow jacket; a founder, maker or developer.", 0.99, { skin: FAIR, hair: "#1fa5a8", hairStyle: "long", outfit: "coat", top: "#ffc63f", under: "#ffffff", legs: "#37306b", eyes: "#14918f", lashes: true, width: 0.94 }),
  c("shopkeeper", "A shop owner with swept brown hair and a moustache, a mint shirt and a navy apron; runs a small business.", 1.02, { skin: WARM, hair: "#6b3b2c", hairStyle: "side", outfit: "shirt", top: "#8fe0c6", under: "#ffffff", legs: "#37306b", apron: "#2f4f9e", moustache: true, eyes: "#7a4a2c", width: 1.1 }),
  c("idol", "A woman with a pink bob in a white and violet dress; a customer, a client.", 0.96, { skin: FAIR, hair: "#ff6fa5", hairStyle: "bob", outfit: "dress", top: "#8c5be0", under: "#ffffff", legs: FAIR, shoes: "#ff4f7b", eyes: "#c23a86", lashes: true, width: 0.92 }),
  c("mechanic", "A mechanic with dark skin, a beard, a yellow hard hat and an orange vest; trades, repairs, delivery.", 1.05, { skin: DEEP, hair: "#241a30", hairStyle: "short", hat: "hardhat", hatColor: "#ffd23f", outfit: "vest", top: "#ff7a2f", under: "#e8ecff", legs: "#3d4a78", beard: true, eyes: "#5a3420", width: 1.16 }),
  c("rival", "A tall man with silver hair in a black suit and a pink tie; a boss, a banker, a rival.", 1.08, { skin: FAIR, hair: "#c9cfe8", hairStyle: "side", outfit: "suit", top: "#2b2650", under: "#ffffff", legs: "#2b2650", tie: "#ff4f7b", eyes: "#8a3bd0", width: 1.06 }),
  c("professor", "A woman with a black bun and glasses in a teal suit; an expert, teacher or accountant.", 0.99, { skin: BROWN, hair: "#241a30", hairStyle: "bun", outfit: "suit", top: "#1f93a8", under: "#ffffff", legs: "#1b6f86", glasses: true, eyes: "#6a3c20", lashes: true }),
  c("doctor", "A doctor with short auburn hair in a long white coat over a pink shirt.", 1.01, { skin: WARM, hair: "#b0452f", hairStyle: "short", outfit: "coat", top: "#ffffff", under: "#ff8fb0", legs: "#3d5a98", eyes: "#2f8f5a" }),
  c("runner", "A girl with an orange ponytail in a sky-blue tee; a student, a young customer, a new hire.", 0.93, { skin: WARM, hair: "#ff8a2f", hairStyle: "pony", outfit: "tee", top: "#54c3ff", under: "#ffffff", legs: "#e63950", shoes: "#ffffff", eyes: "#2f9f5a", lashes: true, width: 0.88 }),
  c("kid", "A small boy with black hair in a green cap and a striped-bright yellow tee.", 0.68, { skin: WARM, hair: "#241a30", hairStyle: "short", hat: "cap", hatColor: "#2fb573", outfit: "tee", top: "#ffd23f", under: "#ffffff", legs: "#3d5a98", shoes: "#e63950", eyes: "#5a3420", headW: 1.14, headH: 1.04 }),
];
export const CAST_BY_ID: Readonly<Record<string, CastDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

export const EXTRAS: readonly FigureSpec[] = [
  { skin: FAIR, hair: "#7a6ab0", hairStyle: "short", outfit: "coat", top: "#8d88c8", legs: "#5a5590" },
  { skin: WARM, hair: "#a0567a", hairStyle: "long", outfit: "dress", top: "#c98ab8", legs: WARM, lashes: true },
  { skin: BROWN, hair: "#3b2a50", hairStyle: "curly", outfit: "shirt", top: "#7fb3cc", legs: "#5a5590" },
  { skin: FAIR, hair: "#c08a5a", hairStyle: "bob", outfit: "coat", top: "#d8a58f", legs: "#5a5590", lashes: true },
  { skin: WARM, hair: "#3b2a50", hairStyle: "side", outfit: "suit", top: "#6f6aa0", legs: "#5a5590", tie: "#c96f8f" },
  { skin: DEEP, hair: "#3b2a50", hairStyle: "pony", outfit: "tee", top: "#8fcab0", legs: "#5a5590", lashes: true },
];
