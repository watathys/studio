// The light of paper pop-up is a season: what the ground, the leaves and the sun are like. Pure data, tuned against
// the measurements in REFERENCE.md. A shot's `light` picks one; between two of them the season spreads over the ground.

export interface Season {
  /** open ground, and the darker mottling in it */
  ground: string; ground2: string;
  /** torn sheets lying on it */
  sheet: string; soil: string;
  /** contour strips, farm tracks, the corrugated path */
  strip: string; track: string; path: string;
  /** grass blades: root, middle, tip */
  blade: readonly [string, string, string];
  /** ferns and big leaves */
  fern: string;
  /** three kinds of round tree */
  leaf: readonly [string, string, string];
  fir: string;
  /** 0..1: snow on the ground, leaves on the trees, how much grass stands, flowers, fallen leaves */
  snow: number; leaves: number; grass: number; flowers: number; litter: number;
  /** the key light and the sky's fill */
  sun: string; sunPower: number; sky: string; skyPower: number;
  /** the print: saturation, contrast, brightness, and a wash over everything */
  sat: number; contrast: number; gain: number; tint: string;
  /** how bright the brightest paper gets in the print, 0..1 of linear light */
  white: number;
  /** 0..1: windows and lamps glow */
  lamps: number;
}

const SUMMER: Season = {
  ground: "#98a04c", ground2: "#848f3a", sheet: "#7cc034", soil: "#9a5230", strip: "#c39a3a", track: "#a06a2a", path: "#cfba8e",
  blade: ["#1f3a08", "#54861a", "#a9c846"], fern: "#4a9220", leaf: ["#5f8f38", "#6d9a36", "#54833c"], fir: "#44754a",
  snow: 0, leaves: 1, grass: 1, flowers: 1, litter: 0,
  sun: "#fff2d6", sunPower: 3.5, sky: "#e6ead8", skyPower: 1.7, sat: 1.1, contrast: 1.1, gain: 1.12, tint: "#fff8e6", white: 0.66, lamps: 0,
};
const SPRING: Season = {
  ...SUMMER, ground: "#b7bf78", ground2: "#a3ae64", sheet: "#8cc85c", blade: ["#2c5012", "#6b9c30", "#bcd66c"], fern: "#5ba038", leaf: ["#7aa83c", "#8cba48", "#9cc452"],
  sun: "#fff6da", sky: "#eef0e4", sat: 0.94, gain: 1.24, tint: "#fffbe8", white: 0.72,
};
const AUTUMN: Season = {
  ground: "#a39a50", ground2: "#8e7a34", sheet: "#8a8a2c", soil: "#85400f", strip: "#c0913c", track: "#9a6230", path: "#cbb382",
  blade: ["#3c2006", "#8f5e1a", "#dcae4a"], fern: "#8f5018", leaf: ["#a01416", "#b0501a", "#8c1418"], fir: "#24512a",
  snow: 0, leaves: 1, grass: 1, flowers: 0, litter: 1,
  sun: "#ffeccb", sunPower: 3.5, sky: "#dfd8cc", skyPower: 1.35, sat: 1.0, contrast: 1.1, gain: 1.12, tint: "#fff4e0", white: 0.6, lamps: 0,
};
const LATE: Season = {
  ground: "#8a8a5c", ground2: "#73734a", sheet: "#6f7d4a", soil: "#744a30", strip: "#ab935a", track: "#845a34", path: "#c3b394",
  blade: ["#2c2010", "#6b5a2a", "#a38d4c"], fern: "#6b4a22", leaf: ["#6a1c18", "#74401f", "#5c2018"], fir: "#24482f",
  snow: 0.16, leaves: 0.8, grass: 0.9, flowers: 0, litter: 0.5,
  sun: "#f7ecd8", sunPower: 2.5, sky: "#c6cad2", skyPower: 1.25, sat: 0.82, contrast: 1.08, gain: 1.04, tint: "#fbf4ea", white: 0.62, lamps: 0.6,
};
const WINTER: Season = {
  ground: "#7c8457", ground2: "#6a7148", sheet: "#5f8a3c", soil: "#6c4a30", strip: "#b7a27c", track: "#8e6a50", path: "#c4b697",
  blade: ["#26260e", "#5d6c2c", "#98ac60"], fern: "#647a34", leaf: ["#5c3a2a", "#5c3a2a", "#5c3a2a"], fir: "#1d4434",
  snow: 1, leaves: 0, grass: 0.3, flowers: 0, litter: 0,
  sun: "#fff6ee", sunPower: 2.5, sky: "#bccaf0", skyPower: 1.5, sat: 0.95, contrast: 1.07, gain: 1.08, tint: "#fbfbff", white: 0.86, lamps: 0,
};
const NIGHT: Season = {
  ...WINTER, sun: "#b9c8ff", sunPower: 1.3, sky: "#7288cc", skyPower: 1.25, sat: 0.9, contrast: 1.08, gain: 0.98, tint: "#dfe6ff", white: 0.8, lamps: 1,
};

/** `day`, `golden`, `dusk` and `night` are the ids every style has; `spring` and `winter` are this one's own. */
export const SEASONS = { day: SUMMER, golden: AUTUMN, dusk: LATE, night: NIGHT, spring: SPRING, winter: WINTER } as const satisfies Record<string, Season>;
export type SeasonId = keyof typeof SEASONS;
export const isSeason = (id: string): id is SeasonId => id in SEASONS;
export const seasonOf = (id: string): SeasonId => (isSeason(id) ? id : "day");

export const SEASON_NOTES: Readonly<Record<SeasonId, string>> = {
  day: "High summer: saturated greens, wild flowers, warm sun. The everyday light.",
  golden: "Autumn: gold grass, crimson and rust trees, fallen leaves, low honey sun. Memory, change, harvest.",
  dusk: "Late autumn, overcast: muted olive and tan, the first snow in patches, lamps on. Doubt, trouble, waiting.",
  night: "A blue winter evening: snow, long blue shade, glowing windows. Quiet, lonely or cosy.",
  spring: "Spring: pale fresh green, blossom, soft light. A new start, good news.",
  winter: "A bright snow day: white ground, blue shadows, bare trees, snow-edged firs. A hard time, a clean slate, contrast.",
};
