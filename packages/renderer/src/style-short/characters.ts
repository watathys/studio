// The cast style-short can draw: big round white heads, ink stick limbs, shaded cloth. The designs are the Podium kit's
// (heads of different sizes and shapes give each one a personality), renamed for the roles brand videos need.
// Pure data (a type-only import), so the catalog can load in Node.
import type { CastSpec } from "./engine/cast";

export interface CharacterDef {
  id: string;
  description: string;
  spec: CastSpec;
}

const c = (id: string, description: string, spec: CastSpec): CharacterDef => ({ id, description, spec });

export const CHARACTERS: CharacterDef[] = [
  c("young_founder", "A tall young man with swooped brown hair in a navy vest; the default 'you' of a story or how-to.",
    { body: "#2a3550", shirt: "#f3efe6", hat: "none", hatColor: "#222", hair: "#6a4024", hairStyle: "swoop", height: 1.76, seed: 43, headW: 0.94, headH: 1.12, headShape: "egg", eyeGap: 38 }),
  c("customer_woman", "A woman with a blonde angled bob in a teal vest, rosy cheeks; a customer, a client, a mum.",
    { body: "#3aa8a0", shirt: "#f3efe6", hat: "none", hatColor: "#222", hair: "#e8c860", bob: true, blush: true, height: 1.62, seed: 41, headW: 0.98, headH: 1.1, headShape: "egg", eyeGap: 36, eyeScale: 0.9 }),
  c("shop_owner", "A stout shop owner with a wide head, red cap, moustache and a grey apron; runs a small business.",
    { body: "#2f5f8f", shirt: "#f3efe6", hat: "cap", hatColor: "#c8352a", hair: "#3a2a20", mustache: true, belly: 0.35, apron: "#3a3a40", height: 1.7, seed: 42, headW: 1.38, headH: 1.0, headShape: "bean", eyeGap: 46, eyeScale: 0.85 }),
  c("buddy_cap", "A friendly guy with a square head, black cap and green vest; a co-worker, friend or sidekick.",
    { body: "#5a7a3a", shirt: "#f3efe6", hat: "cap", hatColor: "#2a2a2a", hair: "#5a3a20", blush: true, height: 1.72, seed: 44, headW: 1.12, headH: 1.0, headShape: "square", eyeGap: 44, eyeScale: 1.1 }),
  c("office_guy", "A thin office worker with a tall narrow head, side-parted black hair, dark suit and red tie.",
    { body: "#2a2a34", shirt: "#ffffff", tie: "#c8352a", hat: "none", hatColor: "#222", hair: "#1a1414", hairStyle: "side", height: 1.74, seed: 45, headW: 0.82, headH: 1.22, headShape: "egg", eyeGap: 32, eyeScale: 0.85 }),
  c("office_woman", "A woman with a dark bob in a plum suit and white collar; a manager, accountant or expert.",
    { body: "#5a3a6a", shirt: "#ffffff", hat: "none", hatColor: "#222", hair: "#2a1c18", bob: true, height: 1.64, seed: 55, headW: 1.0, headH: 1.04, headShape: "round", eyeGap: 38 }),
  c("boss", "A big older boss: bald, white moustache, wide bean-shaped head, waistcoat with a watch chain.",
    { body: "#3a2a2a", shirt: "#f3efe6", hat: "none", hatColor: "#222", hair: "#d8d4cc", hairStyle: "bald", waistcoat: true, mustache: true, belly: 0.2, height: 1.72, seed: 47, headW: 1.4, headH: 1.16, headShape: "bean", eyeGap: 44, eyeScale: 0.8 }),
  c("investor", "A rich investor in a top hat with a moustache and a brown suit; money, deals, banks.",
    { body: "#4a3a3a", shirt: "#ffffff", tie: "#2a2a2a", hat: "tophat", hatColor: "#2a2a2a", hair: "#3a3030", mustache: true, height: 1.7, seed: 51, headW: 1.3, headH: 0.94, headShape: "bean", eyeGap: 48, eyeScale: 0.8 }),
  c("doctor", "A doctor or dentist in a white coat with a light blue collar and a dark mop of hair.",
    { body: "#f4f4f0", shirt: "#7ac8d8", hat: "none", hatColor: "#222", hair: "#1a1414", hairStyle: "mop", blush: true, height: 1.64, seed: 53, headW: 1.0, headH: 1.02, eyeScale: 1.15 }),
  c("salesman", "A cheerful salesman in a red jacket, white cap and black tie, with a moustache.",
    { body: "#c8352a", shirt: "#ffffff", tie: "#2a2a2a", hat: "cap", hatColor: "#f2f0ea", hair: "#3a2a20", mustache: true, belly: 0.3, height: 1.72, seed: 54, headW: 1.24, headH: 1.0, headShape: "bean", eyeGap: 46 }),
  c("teen", "A short teenager with swooped ginger hair in a red vest, rosy cheeks; a student or young customer.",
    { body: "#c8352a", shirt: "#ffffff", hat: "none", hatColor: "#222", hair: "#8a4a24", hairStyle: "swoop", blush: true, height: 1.5, seed: 65, headW: 0.86, headH: 0.9, eyeScale: 1.1 }),
  c("shopper_beanie", "A shopper in a blue beanie and a cream vest; a passer-by or customer.",
    { body: "#f2f0ea", shirt: "#2a2a2a", hat: "beanie", hatColor: "#2f6fd0", hair: "#1a1414", height: 1.62, seed: 64, headW: 1.2, headH: 1.0, headShape: "bean" }),
  c("woman_scarf", "A woman with a blonde mop of hair and a red scarf in a blue vest; a friend or neighbour.",
    { body: "#2a5a7a", shirt: "#f3efe6", hat: "none", hatColor: "#222", hair: "#e0b060", hairStyle: "mop", scarf: "#e8432a", blush: true, height: 1.52, seed: 68, headW: 0.94, headH: 0.98, headShape: "pear" }),
  c("grandpa", "An old man in a flat cap and a brown vest with a wide head; a grandparent or old-timer.",
    { body: "#a85a3a", shirt: "#f3efe6", hat: "flatcap", hatColor: "#4a3a2a", hair: "#c8c4bc", mustache: true, height: 1.6, seed: 67, headW: 1.34, headH: 0.96, headShape: "bean", eyeGap: 48, eyeScale: 0.85 }),
  c("kid", "A small kid with a spiky dark mop and a yellow vest, rosy cheeks.",
    { body: "#e8b84a", shirt: "#ffffff", hat: "none", hatColor: "#222", hair: "#1a1414", hairStyle: "spiky", blush: true, height: 1.2, seed: 69, headW: 0.92, headH: 0.92, eyeScale: 1.15 }),
];

export const CHARACTER_BY_ID: Record<string, CharacterDef> = Object.fromEntries(CHARACTERS.map((x) => [x.id, x]));

/** Background people for crowds: the Podium kit's customers. */
export const EXTRAS: CastSpec[] = [
  { body: "#e8b84a", shirt: "#ffffff", hat: "cap", hatColor: "#2a2a2a", hair: "#1a1414", height: 1.68, seed: 61, headW: 1.14, headH: 0.95, headShape: "square" },
  { body: "#5a8a6a", shirt: "#ffffff", hat: "none", hatColor: "#222", hair: "#3a2a20", hairStyle: "mop", blush: true, height: 1.55, seed: 62, headW: 0.84, headH: 0.86, eyeScale: 1.15 },
  { body: "#8a5ab0", shirt: "#ffffff", hat: "none", hatColor: "#222", hair: "#1a1414", hairStyle: "spiky", height: 1.72, seed: 63, headW: 0.95, headH: 1.15, headShape: "egg", eyeGap: 34 },
  { body: "#2a4a6a", shirt: "#ffffff", hat: "cap", hatColor: "#f2c230", hair: "#1a1414", height: 1.7, seed: 66, headW: 1.0, headH: 1.1, headShape: "square", eyeGap: 36 },
  { body: "#3a3a48", shirt: "#ffffff", tie: "#2f6fd0", hat: "none", hatColor: "#222", hair: "#5a3a20", hairStyle: "mop", height: 1.68, seed: 46, headW: 1.06, headH: 0.94, eyeScale: 1.1 },
  { body: "#1e2a3a", shirt: "#ffffff", tie: "#f2c230", hat: "none", hatColor: "#222", hair: "#9a9aa0", hairStyle: "side", height: 1.74, seed: 48, headW: 1.0, headH: 1.06, headShape: "square" },
  { body: "#3a3a44", shirt: "#ffffff", tie: "#c8352a", hat: "none", hatColor: "#222", hair: "#1a1414", hairStyle: "mop", blush: true, height: 1.62, seed: 49, headW: 1.16, headH: 0.9, eyeGap: 46 },
  { body: "#2a2030", shirt: "#ffffff", tie: "#3a8a4a", hat: "none", hatColor: "#222", hair: "#7a4a2a", hairStyle: "spiky", height: 1.7, seed: 50, headW: 0.9, headH: 1.02, headShape: "pear", eyeScale: 0.9 },
];
