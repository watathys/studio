// The existential cast: black round heads with cream features, told apart by one clothing colour, a silhouette and a
// hat. Our own people, for the roles brand videos need. Pure data.
import type { Wear } from "../flat/wear";

export type Hair = "none" | "pony" | "bun" | "long" | "white" | "curls";
export type Outfit = "hoodie" | "shirt" | "suit" | "coat" | "labcoat" | "dress" | "apron";
export interface PersonLook { color: string; outfit: Outfit; hair?: Hair; hat?: "cap" | "hardhat" | "chef" | "beanie"; hatColor?: string; glasses?: boolean; tie?: string; /** the shirt under an open coat */ under?: string; width?: number; head?: number; /** drawn on them for one video */ worn?: Wear }
export interface CastDef { id: string; description: string; height: number; look: PersonLook }
const c = (id: string, description: string, height: number, look: PersonLook): CastDef => ({ id, description, height, look });

export const CAST: readonly CastDef[] = [
  c("the_one", "The default 'you': a plain figure in an amber hoodie. Carries most stories.", 1, { color: "#e39a2e", outfit: "hoodie" }),
  c("violet_woman", "A woman with a ponytail in a violet hoodie; a founder, a friend, the other half of a story.", 0.96, { color: "#9363d6", outfit: "hoodie", hair: "pony" }),
  c("blue_woman", "A woman with a bun and glasses in a blue shirt; an expert, teacher or designer.", 0.98, { color: "#3c7fd0", outfit: "shirt", hair: "bun", glasses: true }),
  c("coral_dress", "A woman with long hair in a coral dress; a customer, a client, a mum.", 0.95, { color: "#e0604f", outfit: "dress", hair: "long" }),
  c("shopkeeper", "A broad shopkeeper in a teal shirt and a cream apron; runs a small business.", 0.98, { color: "#2f9a94", outfit: "apron", width: 1.25 }),
  c("suit_man", "A tall man in a slate suit and a red tie; a manager, banker or salesman.", 1.06, { color: "#56607e", outfit: "suit", tie: "#e0604f", width: 1.02 }),
  c("old_boss", "An older man with white hair in a brown suit; a boss, a grandfather, experience.", 0.97, { color: "#8a5f46", outfit: "suit", tie: "#f2c66a", hair: "white", width: 1.15 }),
  c("cook", "A cook in a white jacket and chef's hat; food, cafes, restaurants.", 0.99, { color: "#e8ddd0", outfit: "coat", hat: "chef", hatColor: "#f4ece0" }),
  c("builder", "A builder in an orange work jacket and a yellow hard hat; trades, repairs, delivery.", 1.02, { color: "#d8702e", outfit: "shirt", hat: "hardhat", hatColor: "#f2c23e", width: 1.18 }),
  c("doctor", "A doctor in a white coat over a green shirt, with curly hair.", 1, { color: "#e9eef0", outfit: "labcoat", under: "#4f9a86", hair: "curls", glasses: true }),
  c("lab_man", "A scientist in a white lab coat with a tie, glasses and white hair; a professor, a researcher, a psychologist.", 1.02, { color: "#ece8e0", outfit: "labcoat", under: "#5f7fae", tie: "#c9503f", hair: "white", glasses: true, width: 1.08 }),
  c("lab_woman", "A scientist in a white lab coat with her hair in a bun and glasses; a researcher, an expert.", 0.97, { color: "#ece8e0", outfit: "labcoat", under: "#8a6bc4", hair: "bun", glasses: true }),
  c("kid", "A small kid in a sky-blue hoodie and a red cap.", 0.66, { color: "#4aa8d8", outfit: "hoodie", hat: "cap", hatColor: "#e0604f", head: 1.25 }),
];
export const CAST_BY_ID: Readonly<Record<string, CastDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

/** Background people: almost silhouettes. */
export const EXTRAS: readonly PersonLook[] = [
  { color: "#3a3450", outfit: "coat" }, { color: "#453a4e", outfit: "hoodie", hair: "pony" }, { color: "#34405a", outfit: "suit" },
  { color: "#4a3a40", outfit: "dress", hair: "long" }, { color: "#3c4a4e", outfit: "hoodie", hat: "beanie", hatColor: "#4a4460" }, { color: "#403c58", outfit: "shirt", hair: "bun" },
];
