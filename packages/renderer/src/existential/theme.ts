// Existential's colours and measures, ported from Thys's approved template (templates/existential): a dark frame with
// one soft light, black round-headed people in one strong colour, glowing round lettering. Pure data.
import type { Palette, Tone } from "../flat/color";
import type { Light } from "../flat/plan";

export const C = {
  ink: "#0b0a10", inkFar: "#2e2836", hand: "#15121d", cream: "#f4f0ea", rim: "#f2b47e", rimCool: "#9fb4ee",
  gold: "#f2c66a", cyan: "#8dd2f6", coral: "#e0604f",
  capWhite: "#fdfdfd", capGold: "#f5cf72", capOutline: "#0b0810",
} as const;

/** Furniture and things, before the dark of the room is laid over them. */
export const PALETTE: Palette = {
  wall: "#6a4f66", wall2: "#4c5a72", trim: "#9c8794", floor: "#5c4450", floor2: "#46505f", rug: "#a04a4c", wood: "#8a5f4c", woodD: "#5c3e3c",
  metal: "#a6a8b8", metalD: "#6a6c80", dark: "#1c1824", white: "#f0e6da", paper: "#ecdcc4",
  accent: "#d85f4c", accentD: "#97403c", accent2: "#4a83c4", accent2D: "#325a8c", accent3: "#e0b054", accent3D: "#a97c38",
  glass: "#5d7aa4", glow: "#ffd98f", leaf: "#5c8f58", leafD: "#3e6444", pot: "#a8624c",
  sky: "#5d7aa4", cloud: "#c8bccb", sun: "#ffd98f", hill: "#5f7050", hill2: "#7c8a62", grass: "#56682f", road: "#4c4a5e",
  build: "#4c4564", build2: "#3a3a58", build3: "#54486a", board: "#2a2436", boardEdge: "#6a4a42", cash: "#6f9a58", gold: "#f0c060",
};

/** How deep the dark of a room is. */
export const TONES: Readonly<Record<Light, Tone>> = {
  day: { tint: "#2a2036", k: 0.34, dim: 0.8 },
  golden: { tint: "#4a2420", k: 0.4, dim: 0.78 },
  dusk: { tint: "#2c1c3c", k: 0.52, dim: 0.7 },
  night: { tint: "#101430", k: 0.62, dim: 0.6 },
};
/** The colour of the light itself, as r,g,b. */
export const LAMP: Readonly<Record<Light, string>> = { day: "255,232,200", golden: "255,190,112", dusk: "255,186,130", night: "176,196,255" };

export const CAPTION = { y: 0.787, size: 74 / 1920, active: 1.06, outline: 6, maxWords: 4, maxChars: 22 } as const;
export const TITLE = {
  y: 250, size: 102, stagger: 1.3,
  slam: { f: [0, 3, 5, 8, 11], scale: [2.6, 1, 0.7, 1.08, 1], opacity: [0.35, 1, 1, 1, 1], blur: [6, 0, 0, 0, 0] },
} as const;
export const glow = (c: string): string => `0 0 6px ${c}aa, 0 0 18px ${c}66, 0 0 42px ${c}33`;
