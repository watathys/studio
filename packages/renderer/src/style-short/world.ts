// A video's own places, people and things in style-short, as the plan and the camera need them. Pure data, no three.js.
import type { World, WorldPerson } from "@lore/shared";
import { paint, type Palette } from "../flat/color";
import type { Color } from "../flat/shapes";
import { wearOf } from "../flat/wear";
import { BED, DESK, madeOf, ROOM, type MadePlace } from "../made/stage";
import type { CastSpec } from "./engine/cast";
import { CHARACTER_BY_ID, type CharacterDef } from "./characters";
import { SET_BY_ID, type SetDef } from "./sets";
import { PROP_BY_ID, type PropDef } from "./vocab";

/** The film's own paint, for every colour a drawing can ask for. */
export const PAINTS: Palette = {
  wall: "#c9a878", wall2: "#7d97a6", trim: "#e8dcc4", floor: "#7a5638", floor2: "#8f8c86", rug: "#8a3030", wood: "#96683c", woodD: "#58381f",
  metal: "#aeb4bc", metalD: "#666c76", dark: "#28262e", white: "#ece8de", paper: "#e2d5b8",
  accent: "#c8402e", accentD: "#8a2a20", accent2: "#2a8c96", accent2D: "#1c5c66", accent3: "#e2a832", accent3D: "#aa7820",
  glass: "#86aec2", glow: "#ffdf9a", leaf: "#4a8a3c", leafD: "#2f5e2c", pot: "#b05c3a",
  sky: "#8ab8dc", cloud: "#f0f0f0", sun: "#ffd060", hill: "#5a7a4a", hill2: "#7a946a", grass: "#5e6a46", road: "#5a565e",
  build: "#a86a4e", build2: "#6a7e98", build3: "#c49a5a", board: "#f4f4f6", boardEdge: "#6a4a30", cash: "#6aa05a", gold: "#dca434",
};

/** They follow the built-in places along x (PLACE_X), just as far apart. */
const FIRST_X = 7200;
const APART = 400;

function setOf(p: MadePlace, i: number): SetDef {
  const b = p.board;
  const desk = !!p.desk;
  return {
    id: p.id, description: p.description, place: `made:${p.id}`, at: FIRST_X + i * APART, made: p, indoor: !p.outdoor, floorY: 0,
    stage: { x: p.people === "lie" ? [BED.x + BED.long / 2 + 0.4, 1.7] : desk ? [-0.95, 0.95] : [-1.25, 1.25], z: desk ? [0.4, 0.62] : [0.3, 1.1] },
    blocks: p.desk ? [{ x: [-DESK.half, DESK.half], z: [DESK.z0, DESK.z1], top: p.desk.h }] : [],
    home: [0, 1.25, -0.6],
    cam: { x: [-ROOM.half + 0.2, ROOM.half - 0.2], y: [0.6, 3], z: [-0.6, 9] },
    board: b ? { at: [b.x, b.y, b.z], facing: [0, 1], size: [b.w, b.h] } : null,
  };
}

const HAND: PropDef["size"] = [0.2, 0.25, 0.1];
export function setsFor(world: World | undefined): Readonly<Record<string, SetDef | undefined>> {
  return world ? { ...SET_BY_ID, ...Object.fromEntries(Object.values(madeOf(world).places).map((p, i) => [p.id, setOf(p, i)])) } : SET_BY_ID;
}
export function propsFor(world: World | undefined): Readonly<Record<string, PropDef | undefined>> {
  if (!world) return PROP_BY_ID;
  return { ...PROP_BY_ID, ...Object.fromEntries(Object.values(madeOf(world).objects).map((o): [string, PropDef] => [o.id, { id: o.id, description: o.description, kind: o.kind, made: o, ...(o.kind === "held" ? { hand: "own" as const, size: HAND } : { size: [...o.size] }) }])) };
}

/** Somebody's own clothes swapped for the ones this video gives them. */
export function dressCast(spec: CastSpec, w: WorldPerson): CastSpec {
  const { apron: _apron, tie, scarf: _scarf, scarfDots: _dots, hatStripes: _stripes, waistcoat: _waistcoat, ...own } = spec;
  const c = paint(PAINTS, w.color as Color);
  const white = PAINTS.white;
  const cut: Partial<CastSpec> = w.outfit === "lab_coat" ? { body: white, shirt: c } : w.outfit === "apron" ? { body: PAINTS.metalD, shirt: white, apron: c }
    : w.outfit === "suit" ? { body: c, shirt: white, tie: tie ?? PAINTS.accent } : w.outfit === "vest" ? { body: c, shirt: white } : { body: c, shirt: w.outfit === "jacket" ? white : c };
  return { ...own, ...cut, hat: w.hat ?? "none", hatColor: w.hatColor ? paint(PAINTS, w.hatColor as Color) : w.hat === "chef" ? white : c, ...wearOf(w) };
}
export function characterFor(world: World | undefined, id: string): CharacterDef | undefined {
  const w = world?.people.find((p) => p.id === id);
  if (!w) return CHARACTER_BY_ID[id];
  const like = CHARACTER_BY_ID[w.like];
  return like && { ...like, id, description: w.description, spec: dressCast(like.spec, w) };
}
