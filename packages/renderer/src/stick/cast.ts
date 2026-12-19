// The stick cast: everyone is the same line, told apart by hair, a hat and one coloured piece of clothing. Pure data.
import type { CastDef, FigureSpec } from "../flat/figure";

const c = (id: string, description: string, height: number, spec: Omit<FigureSpec, "skin" | "hair" | "legs">): CastDef => ({ id, description, height, spec: { ...spec, skin: "white", hair: "dark", legs: "dark" } });
export const RED = "#ee4b2f";
const PLAIN = "#ffffff";

export const CAST: readonly CastDef[] = [
  c("you", "A stick person in a red shirt with a little quiff; the default 'you' of every explainer.", 1, { hairStyle: "quiff", outfit: "shirt", top: RED }),
  c("maker", "A stick woman with a bun and glasses in a white shirt; a founder, designer or expert.", 0.97, { hairStyle: "bun", outfit: "shirt", top: PLAIN, glasses: true }),
  c("shopkeeper", "A stick shop owner with a moustache and a red apron; runs a small business.", 1, { hairStyle: "side", outfit: "shirt", top: PLAIN, apron: RED, moustache: true, width: 1.12 }),
  c("customer", "A stick woman with a bob in a red dress; a customer, a client.", 0.96, { hairStyle: "bob", outfit: "dress", top: RED }),
  c("boss", "A bald stick man in a white suit with a red tie; a boss, a banker, rules.", 1.04, { hairStyle: "bald", outfit: "suit", top: PLAIN, tie: RED, width: 1.2 }),
  c("builder", "A stick builder in a red hard hat and a vest; trades, repairs, delivery.", 1.02, { hairStyle: "short", hat: "hardhat", hatColor: RED, outfit: "vest", top: PLAIN, beard: true }),
  c("doctor", "A stick doctor in a long white coat with curly hair; health, science, advice.", 0.99, { hairStyle: "curly", outfit: "coat", top: PLAIN }),
  c("cook", "A stick cook in a chef's hat and a red scarf; food, cafes, restaurants.", 1, { hairStyle: "short", hat: "chef", outfit: "coat", top: PLAIN, scarf: RED }),
  c("student", "A stick girl with a ponytail in a red tee; a young customer or new hire.", 0.92, { hairStyle: "pony", outfit: "tee", top: RED, width: 0.9 }),
  c("kid", "A very small stick kid in a red cap.", 0.66, { hairStyle: "short", hat: "cap", hatColor: RED, outfit: "tee", top: PLAIN, headW: 1.25, headH: 1.15 }),
];
export const CAST_BY_ID: Readonly<Record<string, CastDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

const extra = (hairStyle: FigureSpec["hairStyle"], outfit: FigureSpec["outfit"], o: Partial<FigureSpec> = {}): FigureSpec => ({ skin: "white", hair: "dark", legs: "dark", hairStyle, outfit, top: PLAIN, ...o });
/** Background people: no red, so they never pull the eye. */
export const EXTRAS: readonly FigureSpec[] = [
  extra("short", "shirt"), extra("bob", "dress"), extra("curly", "tee"), extra("bald", "coat", { hat: "fedora", hatColor: PLAIN }), extra("long", "shirt"), extra("pony", "dress"),
];
