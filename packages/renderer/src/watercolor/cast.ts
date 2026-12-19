// The watercolour cast: storybook people with big soft heads, in washed-out reds, blues and greens. Pure data.
import type { CastDef, FigureSpec } from "../flat/figure";

const c = (id: string, description: string, height: number, spec: FigureSpec): CastDef => ({ id, description, height, spec });
const [FAIR, WARM, BROWN, DEEP] = ["#fbd9c3", "#ecbd96", "#b98462", "#83583f"] as const;

export const CAST: readonly CastDef[] = [
  c("wanderer", "A young man with tousled brown hair, a moss-green coat and a mustard scarf; the default 'you' of a story.", 1.01, { skin: FAIR, hair: "#8a5c3f", hairStyle: "quiff", outfit: "coat", top: "#8aa878", under: "#f6ecd6", legs: "#6d7c96", scarf: "#e3b04b" }),
  c("gardener", "A woman with long auburn hair, a straw-coloured apron and a pale blue shirt; a maker, a founder.", 0.97, { skin: FAIR, hair: "#c56a3e", hairStyle: "long", outfit: "shirt", top: "#8fb7d6", under: "#f6ecd6", legs: "#7a6a8c", apron: "#ecd08f" }),
  c("grocer", "A kind older grocer with a white moustache, a rust waistcoat and cream sleeves; runs a small shop.", 0.99, { skin: WARM, hair: "#d8d2c8", hairStyle: "side", outfit: "vest", top: "#c9704f", under: "#f6ecd6", legs: "#6b6072", moustache: true, width: 1.14 }),
  c("rose", "A woman with a dark bun in a rose dress; a customer, a client, the one the story follows.", 0.95, { skin: WARM, hair: "#4d3a44", hairStyle: "bun", outfit: "dress", top: "#e08b95", under: "#f6ecd6", legs: WARM, shoes: "#7a5c6c" }),
  c("carpenter", "A bearded carpenter in a blue coat and a knitted orange hat; trades, repairs.", 1.03, { skin: BROWN, hair: "#4a3630", hairStyle: "short", hat: "beanie", hatColor: "#e08a4f", outfit: "coat", top: "#5f87ad", under: "#f6ecd6", legs: "#6b6072", beard: true, width: 1.12 }),
  c("landlord", "A tall man in a plum suit with glasses and a pale tie; a boss, money, rules.", 1.05, { skin: FAIR, hair: "#6f6a78", hairStyle: "bald", outfit: "suit", top: "#8a6f92", under: "#ffffff", legs: "#6a5674", tie: "#e3b04b", glasses: true, width: 1.1 }),
  c("teacher", "A woman with curly dark hair, glasses and a teal suit; an expert, teacher or adviser.", 0.99, { skin: DEEP, hair: "#3a2c30", hairStyle: "curly", outfit: "suit", top: "#5fa39b", under: "#f6ecd6", legs: "#4d7f7d", glasses: true }),
  c("doctor", "A doctor in a long white coat with a pale green collar and a dark bob.", 0.98, { skin: WARM, hair: "#3a2c30", hairStyle: "bob", outfit: "coat", top: "#fbf7ee", under: "#9cc3a0", legs: "#6d7c96" }),
  c("grandma", "A small grandmother with a white bun, glasses and a lilac dress.", 0.86, { skin: FAIR, hair: "#efeae2", hairStyle: "bun", outfit: "dress", top: "#b09ccb", under: "#f6ecd6", legs: FAIR, glasses: true, width: 1.1 }),
  c("child", "A small child in a yellow dress with a brown ponytail.", 0.67, { skin: WARM, hair: "#6f4632", hairStyle: "pony", outfit: "dress", top: "#f0c24f", under: "#ffffff", legs: WARM, shoes: "#c9704f", headW: 1.14, headH: 1.06 }),
];
export const CAST_BY_ID: Readonly<Record<string, CastDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

/** Background people: paler still. */
export const EXTRAS: readonly FigureSpec[] = [
  { skin: FAIR, hair: "#a98a72", hairStyle: "short", hat: "flatcap", hatColor: "#a3a08f", outfit: "coat", top: "#b5b7a6", legs: "#94919e" },
  { skin: WARM, hair: "#7a5c4c", hairStyle: "bob", outfit: "dress", top: "#e5b3a8", legs: WARM },
  { skin: DEEP, hair: "#4a3c3c", hairStyle: "curly", outfit: "shirt", top: "#a9c6d6", legs: "#94919e" },
  { skin: FAIR, hair: "#c8a36a", hairStyle: "long", outfit: "coat", top: "#c9b3d0", legs: "#94919e" },
  { skin: BROWN, hair: "#4a3c3c", hairStyle: "side", outfit: "suit", top: "#a7b3c4", legs: "#94919e", tie: "#d9a45f" },
  { skin: WARM, hair: "#8a6a52", hairStyle: "pony", outfit: "tee", top: "#e8cf8f", legs: "#94919e" },
];
