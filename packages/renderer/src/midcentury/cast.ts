// The mid-century cast: simple print-shop people in flat colours, for the roles brand videos need. Pure data.
import type { CastDef, FigureSpec } from "../flat/figure";

const c = (id: string, description: string, height: number, spec: FigureSpec): CastDef => ({ id, description, height, spec });

const LIGHT = "#f2c7a0";
const TAN = "#d99f72";
const BROWN = "#9a6240";
const DEEP = "#6f4630";

export const CAST: readonly CastDef[] = [
  c("founder", "A young man with a dark quiff, mustard shirt and teal trousers; the default 'you' of a story or how-to.", 1.02, { skin: TAN, hair: "#33241f", hairStyle: "quiff", outfit: "shirt", top: "#e8b43a", under: "#f4ead5", legs: "#2f6f6a" }),
  c("maker_woman", "A woman with a black bun and round glasses in a coral shirt; a founder, designer or expert.", 0.97, { skin: LIGHT, hair: "#2b2420", hairStyle: "bun", outfit: "shirt", top: "#e4613f", under: "#f4ead5", legs: "#3b4766", glasses: true }),
  c("shop_owner", "A stout shop owner with a moustache, blue shirt and cream apron; runs a small business.", 0.98, { skin: LIGHT, hair: "#6b4630", hairStyle: "side", outfit: "shirt", top: "#6f8fb8", under: "#f4ead5", legs: "#4a3f38", apron: "#f4ead5", moustache: true, width: 1.22, headW: 1.16, headH: 0.94 }),
  c("customer_woman", "A woman with a red-brown bob in a teal dress; a customer, a client, a mum.", 0.95, { skin: LIGHT, hair: "#9a4a2e", hairStyle: "bob", outfit: "dress", top: "#3fa7a0", under: "#f4ead5", legs: LIGHT, shoes: "#e4613f" }),
  c("office_man", "A thin office man with side-parted hair, glasses, grey suit and coral tie.", 1.05, { skin: BROWN, hair: "#231a18", hairStyle: "side", outfit: "suit", top: "#5f6f86", under: "#fbf6ea", legs: "#4c5a70", tie: "#e4613f", glasses: true, width: 0.9, headW: 0.9, headH: 1.1 }),
  c("manager", "A woman with a short dark bob in a plum suit; a manager, accountant or adviser.", 1, { skin: DEEP, hair: "#1f1715", hairStyle: "bob", outfit: "suit", top: "#7d4f78", under: "#f4ead5", legs: "#5d3a5a" }),
  c("boss", "A big older boss, bald with a white moustache, brown suit and mustard tie.", 1.02, { skin: LIGHT, hair: "#e9e1d2", hairStyle: "bald", outfit: "suit", top: "#8a5a3c", under: "#fbf6ea", legs: "#6f4630", tie: "#e8b43a", moustache: true, width: 1.28, headW: 1.2, headH: 1.02 }),
  c("cook", "A cook in a white chef's hat, white jacket and coral scarf; food, cafes, restaurants.", 1, { skin: TAN, hair: "#2b2420", hairStyle: "short", hat: "chef", outfit: "coat", top: "#fbf6ea", under: "#f4ead5", legs: "#4c5a70", scarf: "#e4613f", width: 1.06 }),
  c("builder", "A builder in a mustard hard hat, coral vest and blue trousers; trades, repairs, delivery.", 1.02, { skin: BROWN, hair: "#231a18", hairStyle: "short", hat: "hardhat", hatColor: "#e8b43a", outfit: "vest", top: "#e4613f", under: "#f4ead5", legs: "#5b789e", width: 1.1, beard: true }),
  c("doctor", "A doctor or dentist in a long white coat with a teal collar and curly hair.", 0.99, { skin: DEEP, hair: "#2b1c18", hairStyle: "curly", outfit: "coat", top: "#fbf6ea", under: "#3fa7a0", legs: "#3b4766" }),
  c("grandma", "A small grandmother with a white bun, glasses and a dusty-blue dress.", 0.86, { skin: LIGHT, hair: "#efe9dc", hairStyle: "bun", outfit: "dress", top: "#86a2c4", under: "#fbf6ea", legs: LIGHT, glasses: true, width: 1.1 }),
  c("student", "A student with a ponytail, olive tee and cap-sleeves; a young customer or new hire.", 0.93, { skin: TAN, hair: "#4a2c1e", hairStyle: "pony", outfit: "tee", top: "#a7ae5b", under: "#f4ead5", legs: "#3b4766", width: 0.92 }),
  c("kid", "A small kid in a coral cap and a mustard tee.", 0.68, { skin: BROWN, hair: "#231a18", hairStyle: "short", hat: "cap", hatColor: "#e4613f", outfit: "tee", top: "#e8b43a", under: "#f4ead5", legs: "#257a74", width: 1.05, headW: 1.25, headH: 1.15 }),
];
export const CAST_BY_ID: Readonly<Record<string, CastDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

/** Background people. */
export const EXTRAS: readonly FigureSpec[] = [
  { skin: TAN, hair: "#4a2c1e", hairStyle: "short", hat: "fedora", hatColor: "#8a5a3c", outfit: "coat", top: "#a8704a", legs: "#4a3f38" },
  { skin: LIGHT, hair: "#c98a3a", hairStyle: "bob", outfit: "dress", top: "#f0917a", legs: LIGHT },
  { skin: DEEP, hair: "#1f1715", hairStyle: "curly", outfit: "shirt", top: "#8acfc6", legs: "#4c5a70" },
  { skin: LIGHT, hair: "#33241f", hairStyle: "side", outfit: "suit", top: "#86a2c4", legs: "#5f6f86", tie: "#e8b43a" },
  { skin: BROWN, hair: "#231a18", hairStyle: "long", outfit: "coat", top: "#cbd08e", legs: "#4a3f38" },
  { skin: TAN, hair: "#6b4630", hairStyle: "quiff", outfit: "tee", top: "#d98f82", legs: "#3b4766", width: 1.15 },
];
