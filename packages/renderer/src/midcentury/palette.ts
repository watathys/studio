// Mid-century's colours: a 1950s print palette (coral, mustard, teal, dusty blue, olive, cream) and its four lights.
import type { Palette, Tone } from "../flat/color";
import type { FigureLook } from "../flat/figure";
import type { Light } from "../flat/plan";

export const INK = "#2b2420";
export const PAPER = "#f4ead5";

export const PALETTE: Palette = {
  wall: "#9ccabf", wall2: "#efcb78", trim: "#f7eedb", floor: "#cf9a62", floor2: "#7da79f", rug: "#e0694a", wood: "#bd7f50", woodD: "#82502f",
  metal: "#cdd2cc", metalD: "#8c9793", dark: "#332c33", white: "#fbf6ea", paper: "#f4ead5",
  accent: "#e4613f", accentD: "#b8452b", accent2: "#3fa7a0", accent2D: "#257a74", accent3: "#e8b43a", accent3D: "#c88f24",
  glass: "#bfdcdc", glow: "#fdebb0", leaf: "#a7ae5b", leafD: "#737f3a", pot: "#d98f82",
  sky: "#b7d8d2", cloud: "#fbf6ea", sun: "#f0b53c", hill: "#a7ae5b", hill2: "#cbd08e", grass: "#8f9c4a", road: "#8f858c",
  build: "#e9a791", build2: "#86a2c4", build3: "#e8c36a", board: "#fbf3df", boardEdge: "#82502f", cash: "#93b870", gold: "#e8b43a",
};

export const TONES: Readonly<Record<Light, Tone>> = {
  day: { tint: "#ffffff", k: 0, dim: 1 },
  golden: { tint: "#f29a3f", k: 0.24, dim: 1 },
  dusk: { tint: "#5a4f8c", k: 0.46, dim: 0.94 },
  night: { tint: "#1f2c52", k: 0.62, dim: 0.92 },
};

export const LOOK: FigureLook = { ink: INK, blush: "#eb9d88", nose: INK, mouth: "#a63a26", head: 1.22, outlineHands: true };
