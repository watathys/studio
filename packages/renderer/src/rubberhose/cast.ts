// The rubber-hose cast: our own people with things for heads, in the poster colours of a hand-painted 1930s cartoon. Pure data.
import type { CritterSpec } from "./figure";

export interface CritterDef { id: string; description: string; /** 1 = adult */ height: number; spec: CritterSpec }
const c = (id: string, description: string, height: number, spec: CritterSpec): CritterDef => ({ id, description, height, spec });

const CREAM = "#fff3d9";

export const CAST: readonly CritterDef[] = [
  c("penny", "A cheerful gold coin in a striped shirt and teal shorts; the default 'you' of a story or how-to, money matters.", 1, { head: "coin", c: "#ffcf45", c2: "#e2962c", nose: "#f08a3a", blush: "#f79a5a", wear: "shorts", cloth: "#1f9c96", trim: CREAM, shirt: "#e2503f", shoes: "#c9502f" }),
  c("apple_grocer", "A shiny red apple with a leaf, in an apron and bow tie; a shop owner, runs a small business.", 1.02, { head: "apple", c: "#e5483a", c2: "#6fae3f", nose: "#ffb08a", blush: "#ff8b74", wear: "apron", cloth: "#2f6f9e", trim: CREAM, shirt: "#f2c14e", shoes: "#6b3f2a", tie: "#2f6f9e", width: 1.1 }),
  c("bulb_maker", "A glowing light bulb with long lashes in a purple dress; a founder, inventor or designer with ideas.", 1, { head: "bulb", c: "#ffeeb0", c2: "#b9c3c9", nose: "#f4a93c", wear: "dress", cloth: "#8a55b5", trim: "#ffd75e", shoes: "#e0564a", lashes: true }),
  c("blossom", "A pink flower with lashes in a green dress; a customer, a client, a neighbour.", 0.97, { head: "flower", c: "#f57fa5", c2: "#ffe08a", nose: "#f2933f", wear: "dress", cloth: "#4fa35a", trim: CREAM, shoes: "#d8456f", lashes: true }),
  c("bear_builder", "A big honey-brown bear in blue overalls and a hard hat; trades, repairs, delivery.", 1.05, { head: "bear", c: "#b9713a", c2: "#f3cf9c", nose: "#3a2624", blush: "#e58a5c", wear: "overalls", cloth: "#3b7fc0", trim: "#ffd75e", shirt: "#e5483a", shoes: "#5b3a2b", hat: "hardhat", hatColor: "#ffc93c", width: 1.2 }),
  c("moneybag_boss", "A stuffed money sack with a monocle and a top hat, in a dark suit; a boss, a banker, big money.", 1, { head: "sack", c: "#d9b27a", c2: "#8a5a34", nose: "#e58a5c", blush: "#e8946a", wear: "suit", cloth: "#39456e", trim: "#ffcf45", shoes: "#3a2a2e", hat: "tophat", hatColor: "#39456e", tie: "#d63f36", monocle: true, width: 1.26 }),
  c("clock_doctor", "An alarm clock with round glasses in a white coat; an expert, doctor, teacher or accountant.", 0.99, { head: "clock", c: "#e0564a", c2: "#ffc93c", nose: "#f28c5a", wear: "coat", cloth: "#f6f1e6", trim: "#3f9fae", shoes: "#3f6f86", glasses: true }),
  c("pencil_clerk", "A sharp yellow pencil in a green suit; office work, rules, a rival.", 1.04, { head: "pencil", c: "#f9b931", c2: "#3a2a2e", nose: "#f07f63", blush: "#f58a4a", wear: "suit", cloth: "#3f8a63", trim: "#ffd75e", shoes: "#5b3a2b", tie: "#d63f36", width: 0.94 }),
  c("cupcake_cook", "A frosted cupcake with a cherry on top, in a white apron; food, cafes, restaurants.", 1, { head: "cupcake", c: "#f78fb0", c2: "#f0c27c", nose: "#e0564a", wear: "apron", cloth: "#5bb0c4", trim: CREAM, shirt: "#5bb0c4", shoes: "#8a4a6a", lashes: true, width: 1.08 }),
  c("egg_kid", "A tiny egg with three hairs and a crack, in a striped shirt; a kid, a beginner, a small surprise.", 0.72, { head: "egg", c: "#fdf0d2", c2: "#f4a93c", nose: "#f2933f", wear: "shorts", cloth: "#3f7fc4", trim: CREAM, shirt: "#59b36a", shoes: "#e0564a", width: 1.06 }),
];
export const CAST_BY_ID: Readonly<Record<string, CritterDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

/** Background people. */
export const EXTRAS: readonly CritterSpec[] = [
  { head: "mushroom", c: "#d8553f", c2: "#f6e3bf", nose: "#e58a5c", wear: "coat", cloth: "#6b7fb0", trim: CREAM, shoes: "#5b3a2b" },
  { head: "cat", c: "#8d93ad", c2: "#f3e4d0", nose: "#e5748a", wear: "dress", cloth: "#e2a23c", trim: CREAM, shoes: "#5b3a2b", lashes: true },
  { head: "lemon", c: "#f6d743", c2: "#6fae3f", nose: "#f09a3c", wear: "shorts", cloth: "#5b79b8", trim: CREAM, shirt: "#c96a4a", shoes: "#8a4a3a" },
  { head: "bear", c: "#8a6a5a", c2: "#e6cfae", nose: "#3a2624", wear: "suit", cloth: "#5f8a86", trim: CREAM, shoes: "#3a2a2e", tie: "#c9502f", width: 1.12 },
  { head: "apple", c: "#8fbf4a", c2: "#4f8a3a", nose: "#f4c27a", wear: "overalls", cloth: "#a8653f", trim: CREAM, shirt: CREAM, shoes: "#5b3a2b" },
  { head: "flower", c: "#7fa8e0", c2: "#ffe9a8", nose: "#f2a24f", wear: "dress", cloth: "#b0608f", trim: CREAM, shoes: "#5b3a2b", lashes: true },
];
