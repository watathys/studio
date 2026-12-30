// A video's own places and things in paper pop-up: next to the style's, as the plan and the camera need them. Pure data.
import type { World } from "@lore/shared";
import type { Palette } from "../flat/color";
import { BED, madeOf, ROOM, type MadePlace } from "../made/stage";
import { PLACE_BY_ID, type Place } from "./places";
import { PROP_BY_ID, type PaperProp } from "./props";

export type PropsById = Readonly<Record<string, PaperProp | undefined>>;

/** Craft paper, for every colour a drawing can ask for. */
export const PAPERS: Palette = {
  wall: "#dfc79a", wall2: "#a9c3bd", trim: "#f0e4c8", floor: "#b98650", floor2: "#b9b3a2", rug: "#b4412a", wood: "#b07a48", woodD: "#6f452b",
  metal: "#c3c2ba", metalD: "#85878a", dark: "#37313f", white: "#f6efdf", paper: "#efe2c4",
  accent: "#c8472f", accentD: "#8f2c1f", accent2: "#2f95a0", accent2D: "#1f646e", accent3: "#e5a93a", accent3D: "#b57d22",
  glass: "#8fb6c0", glow: "#ffe7a6", leaf: "#5c9a34", leafD: "#3a7424", pot: "#bb5a35",
  sky: "#a8cbd6", cloud: "#f6efdf", sun: "#f0b53c", hill: "#8ba04a", hill2: "#b9bd6e", grass: "#7c9c3c", road: "#8f887f",
  build: "#cf8a63", build2: "#7f97ab", build3: "#dcb866", board: "#f7edd6", boardEdge: "#8a5733", cash: "#7fae62", gold: "#e0a93c",
};

const FLOOR = [2.75, -2.1, 1.85] as const;
const LEAN = 0.06;

function placeOf(p: MadePlace): Place {
  const b = p.board;
  const desk = p.people === "behind" || p.people === "sit";
  const lamp = p.lamps[0] ?? (p.outdoor ? undefined : [0, 2.3, 0] as const);
  return {
    id: p.id, description: p.description, made: p, aim: [0, 1.02, 0], span: 7.2,
    x: p.people === "lie" ? [BED.x + BED.long / 2 + 0.35, 1.9] : desk ? [-1.05, 1.05] : [-1.35, 1.35], z: p.people === "sit" ? 0.66 : ROOM.people,
    ...(b ? { board: { at: [b.x, b.y, b.z] as const, w: b.w, h: b.h, lean: LEAN } } : {}),
    ...(p.outdoor && p.floor === "grass" ? {} : { floor: FLOOR }), ...(lamp ? { lamp } : {}),
  };
}

export const placesFor = (world: World | undefined): Readonly<Record<string, Place>> => (world ? { ...PLACE_BY_ID, ...Object.fromEntries(Object.values(madeOf(world).places).map((p) => [p.id, placeOf(p)])) } : PLACE_BY_ID);
export const propsFor = (world: World | undefined): PropsById =>
  (world ? { ...PROP_BY_ID, ...Object.fromEntries(Object.values(madeOf(world).objects).map((o): [string, PaperProp] => [o.id, { id: o.id, description: o.description, kind: o.kind, size: [o.size[0], o.size[1]], rise: "grow", made: o }])) } : PROP_BY_ID);
