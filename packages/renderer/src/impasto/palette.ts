// Impasto's colours: thick oil on canvas, ochre and cobalt against violet shade, and its four lights.
import type { Palette, Tone } from "../flat/color";
import type { FigureLook } from "../flat/figure";
import type { Light } from "../flat/plan";

export const INK = "#241c22";

export const PALETTE: Palette = {
  wall: "#d9a860", wall2: "#7fa3a8", trim: "#efe0bd", floor: "#9c6440", floor2: "#6f7f86", rug: "#b23a34", wood: "#94552f", woodD: "#5f3423",
  metal: "#a9b3b6", metalD: "#66737c", dark: "#2a2430", white: "#f6ecd4", paper: "#f0e2bf",
  accent: "#d63a2c", accentD: "#9c261f", accent2: "#2f62b4", accent2D: "#1f447f", accent3: "#f0b02c", accent3D: "#c98018",
  glass: "#9cc3cf", glow: "#ffdf8a", leaf: "#5f8f45", leafD: "#37602f", pot: "#b8603c",
  sky: "#79aed0", cloud: "#f6ead2", sun: "#ffcb52", hill: "#6f9148", hill2: "#9db06a", grass: "#6a8a3c", road: "#7c7590",
  build: "#cc8350", build2: "#8a7fb4", build3: "#d8a24c", board: "#f2e6c8", boardEdge: "#5f3423", cash: "#7fa65a", gold: "#f0b02c",
};

export const TONES: Readonly<Record<Light, Tone>> = {
  day: { tint: "#fff3d6", k: 0.05, dim: 1 },
  golden: { tint: "#f08a34", k: 0.26, dim: 1 },
  dusk: { tint: "#5c4a92", k: 0.4, dim: 0.86 },
  night: { tint: "#1c2a5e", k: 0.56, dim: 0.74 },
};

/** The sky from top to horizon. */
export const SKIES: Readonly<Record<Light, readonly [string, string, string]>> = {
  day: ["#4f8fc4", "#86b9d4", "#f0e3c0"],
  golden: ["#5f86b4", "#eeae6c", "#ffd074"],
  dusk: ["#2f4a94", "#8c6aa4", "#f59a50"],
  night: ["#141d4c", "#283a7c", "#5a5a98"],
};

/** How hard the lamps shine, and the light of the room on everyone. */
export const GLOW: Readonly<Record<Light, number>> = { day: 0.2, golden: 0.35, dusk: 0.75, night: 0.85 };

export const LOOK: FigureLook = { ink: INK, blush: "#d8705a", nose: "#a5573c", mouth: "#8c2a24", head: 1.08, outlineHands: false };
