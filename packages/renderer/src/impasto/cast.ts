// The impasto cast: people built from slabs of oil paint, one strong colour each, so they read against a busy ground.
import type { CastDef, FigureSpec } from "../flat/figure";

const c = (id: string, description: string, height: number, spec: FigureSpec): CastDef => ({ id, description, height, spec });
const PALE = "#ecb78e";
const OLIVE = "#c98d5e";
const BROWN = "#8f5a38";
const DEEP = "#633d2b";

export const CAST: readonly CastDef[] = [
  c("baker", "A round baker in a white jacket, white hat and red scarf; food shops, cafes, small businesses.", 0.97, { skin: PALE, hair: "#5a3524", hairStyle: "short", hat: "chef", outfit: "coat", top: "#f4ead0", under: "#f4ead0", legs: "#4a5674", scarf: "#d63a2c", moustache: true, width: 1.2, headW: 1.12 }),
  c("painter", "A young woman with curly dark hair, a cobalt shirt and an ochre apron; a maker, founder or designer.", 0.98, { skin: OLIVE, hair: "#2a1c1c", hairStyle: "curly", outfit: "shirt", top: "#2f62b4", under: "#f0e2bf", legs: "#4a3a4c", apron: "#e0a030" }),
  c("red_coat", "A woman in a bright red coat with long auburn hair; a customer, a client, the one the story follows.", 0.97, { skin: PALE, hair: "#b4572a", hairStyle: "long", outfit: "coat", top: "#d63a2c", under: "#f0e2bf", legs: "#33283a" }),
  c("young_man", "A young man in an orange tee and blue trousers with a swept-up dark fringe; the default 'you'.", 1.02, { skin: BROWN, hair: "#1f1618", hairStyle: "quiff", outfit: "tee", top: "#ec7a2c", under: "#f0e2bf", legs: "#33508c" }),
  c("merchant", "A tall shop owner with a grey beard, green waistcoat and cream sleeves; runs the place.", 1.05, { skin: OLIVE, hair: "#b7aea2", hairStyle: "side", outfit: "vest", top: "#2f7a55", under: "#f0e2bf", legs: "#4a3428", beard: true }),
  c("banker", "A stern older man in a violet-black suit and a fedora with a gold tie; money, bosses, rules.", 1.04, { skin: PALE, hair: "#d9d0c0", hairStyle: "bald", hat: "fedora", hatColor: "#3a3046", outfit: "suit", top: "#463a5a", under: "#f4ead0", legs: "#352c44", tie: "#f0b02c", moustache: true, width: 1.12 }),
  c("adviser", "A woman with a black bun, glasses and a teal suit; an expert, teacher or accountant.", 1, { skin: DEEP, hair: "#1c1416", hairStyle: "bun", outfit: "suit", top: "#1f8088", under: "#f0e2bf", legs: "#175a62", glasses: true }),
  c("worker", "A broad worker in a yellow hard hat, blue coat and orange scarf; trades, repairs, delivery.", 1.03, { skin: BROWN, hair: "#1f1618", hairStyle: "short", hat: "hardhat", hatColor: "#f0b02c", outfit: "coat", top: "#33609c", under: "#f0e2bf", legs: "#4a3428", scarf: "#ec7a2c", beard: true, width: 1.15 }),
  c("doctor", "A doctor in a long white coat over a green collar, short dark hair.", 1, { skin: OLIVE, hair: "#3a241c", hairStyle: "side", outfit: "coat", top: "#f4ecd8", under: "#4f9a6a", legs: "#3c4a6c", glasses: true }),
  c("grandfather", "A small grandfather in a flat cap, brown coat and red scarf with a white moustache.", 0.88, { skin: PALE, hair: "#f0e8d8", hairStyle: "bald", hat: "flatcap", hatColor: "#6a4a34", outfit: "coat", top: "#8c5a34", under: "#f0e2bf", legs: "#4a3a3c", scarf: "#b2302a", moustache: true, width: 1.08 }),
  c("girl", "A small girl in a yellow dress with two-tone boots and a brown bob.", 0.68, { skin: OLIVE, hair: "#4a2a1c", hairStyle: "bob", outfit: "dress", top: "#f4bc2c", under: "#2f62b4", legs: OLIVE, shoes: "#2f62b4", headW: 1.25, headH: 1.15 }),
];
export const CAST_BY_ID: Readonly<Record<string, CastDef>> = Object.fromEntries(CAST.map((x) => [x.id, x]));

/** Background people: dark coats, so the cast stays the brightest thing in the frame. */
export const EXTRAS: readonly FigureSpec[] = [
  { skin: OLIVE, hair: "#2a1c1c", hairStyle: "short", hat: "fedora", hatColor: "#3c3444", outfit: "coat", top: "#4c4560", legs: "#2c2634" },
  { skin: PALE, hair: "#6a3a24", hairStyle: "bob", outfit: "coat", top: "#6a4250", legs: "#2c2634" },
  { skin: DEEP, hair: "#1c1416", hairStyle: "curly", outfit: "coat", top: "#3c5a6c", legs: "#2c2634" },
  { skin: PALE, hair: "#3a241c", hairStyle: "side", hat: "flatcap", hatColor: "#5a4434", outfit: "coat", top: "#5f4a3c", legs: "#2c2634" },
  { skin: BROWN, hair: "#1f1618", hairStyle: "long", outfit: "coat", top: "#4f5a44", legs: "#2c2634" },
  { skin: OLIVE, hair: "#4a2a1c", hairStyle: "bun", outfit: "coat", top: "#54507a", legs: "#2c2634", width: 1.1 },
];
