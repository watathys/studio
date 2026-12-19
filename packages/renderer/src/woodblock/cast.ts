// The woodblock cast: townspeople in robes, ours from head to foot. Pure data.
import type { CastDef, FigureSpec } from "../flat/figure";

const c = (id: string, description: string, height: number, spec: FigureSpec): CastDef => ({ id, description, height, spec });
const [PALE, WARM, TAN] = ["#f7dfc4", "#eec49c", "#d09d72"] as const;
const HAIR = "#2a2a38";
export const INDIGO = "#2f5378";
export const BRICK = "#c4503a";
export const OCHRE = "#dca548";
export const MOSS = "#7c9064";
export const PLUM = "#80566f";
export const SKY = "#8fb3bf";
export const CREAM = "#f3e6cb";

export const CAST: readonly CastDef[] = [
  c("merchant", "A merchant with a topknot in a waved indigo robe with a red sash; runs a shop, the default owner.", 1, { skin: WARM, hair: HAIR, hairStyle: "topknot", outfit: "kimono", top: INDIGO, under: CREAM, legs: CREAM, tie: BRICK, width: 1.1 }),
  c("painter", "A woman with pinned-up hair and a gold pin in a dotted brick-red robe; a maker, designer or founder.", 0.96, { skin: PALE, hair: HAIR, hairStyle: "pinned", outfit: "kimono", top: BRICK, under: CREAM, legs: CREAM, tie: INDIGO, width: 0.94 }),
  c("traveller", "A young traveller in a wide straw hat and a checked moss-green robe; the default 'you' of a story.", 1, { skin: WARM, hair: HAIR, hairStyle: "short", hat: "kasa", hatColor: OCHRE, outfit: "kimono", top: MOSS, under: CREAM, legs: INDIGO, tie: PLUM }),
  c("lady", "A lady with pinned-up hair in a pale-blue waved robe with an ochre sash; a customer, a client.", 0.95, { skin: PALE, hair: HAIR, hairStyle: "pinned", outfit: "kimono", top: SKY, under: "#ffffff", legs: CREAM, tie: OCHRE, width: 0.93 }),
  c("carpenter", "A strong carpenter with a headband and beard in a short ochre coat and indigo trousers; trades, repairs.", 1.03, { skin: TAN, hair: HAIR, hairStyle: "short", hat: "headband", hatColor: CREAM, outfit: "vest", top: OCHRE, under: TAN, legs: INDIGO, beard: true, width: 1.16 }),
  c("magistrate", "A stern magistrate with a topknot and moustache in a striped plum robe; a boss, rules, money.", 1.06, { skin: PALE, hair: "#5a5a66", hairStyle: "topknot", outfit: "kimono", top: PLUM, under: "#ffffff", legs: CREAM, tie: OCHRE, moustache: true, width: 1.16 }),
  c("scholar", "An old scholar with round glasses, white hair and a beard in a cream robe; an expert, doctor or teacher.", 0.97, { skin: PALE, hair: "#f3efe6", hairStyle: "topknot", outfit: "kimono", top: CREAM, under: INDIGO, legs: CREAM, tie: INDIGO, glasses: true, beard: true }),
  c("cook", "A round cook with a headband, an indigo apron and rolled sleeves; food, cafes.", 0.98, { skin: WARM, hair: HAIR, hairStyle: "short", hat: "headband", hatColor: BRICK, outfit: "tee", top: CREAM, legs: MOSS, apron: INDIGO, width: 1.2 }),
  c("grandmother", "A small grandmother with white pinned hair in a moss robe.", 0.86, { skin: PALE, hair: "#ece7dc", hairStyle: "pinned", outfit: "kimono", top: MOSS, under: CREAM, legs: CREAM, tie: BRICK, width: 1.08 }),
  c("child", "A small child with a little topknot in a dotted yellow robe.", 0.66, { skin: WARM, hair: HAIR, hairStyle: "topknot", outfit: "kimono", top: OCHRE, under: "#ffffff", legs: CREAM, tie: BRICK, headW: 1.2, headH: 1.1 }),
];
export const CAST_BY_ID: Readonly<Record<string, CastDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

const extra = (hairStyle: FigureSpec["hairStyle"], top: FigureSpec["top"], o: Partial<FigureSpec> = {}): FigureSpec => ({ skin: PALE, hair: "#4a4a58", hairStyle, outfit: "kimono", top, under: CREAM, legs: CREAM, tie: "#8a8378", ...o });
export const EXTRAS: readonly FigureSpec[] = [
  extra("topknot", "#8d9aa6"), extra("pinned", "#c99a8a"), extra("short", "#a8a27e", { hat: "kasa", hatColor: "#c9ab74" }), extra("pinned", "#a9b8b8"), extra("topknot", "#b89c74"), extra("short", "#8f7f8c", { hat: "headband", hatColor: CREAM }),
];
