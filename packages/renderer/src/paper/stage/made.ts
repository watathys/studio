// A video's own places and things, cut from card: every shape of the drawing is a block, a slab or a cut card as thick
// as made/solid.ts says. The room round them is the one every paper room has.
import { mix, paint } from "../../flat/color";
import type { Pt } from "../../flat/geom";
import type { Color } from "../../flat/shapes";
import { isBox, type Solid } from "../../made/solid";
import { BED, DESK, ROOM, type MadePlace } from "../../made/stage";
import { PAPERS } from "../world";
import { Kit, type Ink, type Print } from "./kit";
import type { Piece } from "./rise";
import { pane } from "./buildings";

const PRINTS: Partial<Record<string, Print>> = { wood: "wood", woodD: "wood", floor: "wood", white: "pulp", paper: "pulp", wall: "pulp", wall2: "pulp", trim: "pulp", glow: "glow" };
const inkOf = (c: Color, lit = false): Ink => (lit ? { c: paint(PAPERS, c), print: "glow", bare: true } : { c: paint(PAPERS, c), print: PRINTS[c] ?? "hatch" });
const SKY: Ink = { c: "#4a80ac", print: "pulp", bare: true }; // the light of the place tints it: blue sky by day, deep blue by night
const FINE = 0.05; // smaller than this has no cream edge: it would be all edge

export function build(k: Kit, solids: readonly Solid[]): void {
  for (const s of solids) {
    const ink = inkOf(s.c, s.lit);
    const b = isBox(s.p);
    const deep = s.z1 - s.z0;
    if (b) {
      const small = Math.min(b.x1 - b.x0, b.y1 - b.y0) < FINE;
      k.at([(b.x0 + b.x1) / 2, b.y0, (s.z0 + s.z1) / 2], () => k.box(b.x1 - b.x0, b.y1 - b.y0, deep, small ? { ...ink, bare: true } : ink));
    } else {
      const wide = Math.min(Math.max(...s.p.map(([x]) => x)) - Math.min(...s.p.map(([x]) => x)), Math.max(...s.p.map(([, y]) => y)) - Math.min(...s.p.map(([, y]) => y)));
      k.at([0, 0, (s.z0 + s.z1) / 2], () => k.card(s.p, deep, ink, { line: wide < FINE * 2 || s.lit ? 0 : 0.01, edge: mix(paint(PAPERS, s.c), "#efe2c4", 0.35) }));
    }
  }
}

function desk(k: Kit, d: NonNullable<MadePlace["desk"]>): void {
  const [w, deep] = [DESK.half * 2, DESK.z1 - DESK.z0];
  const front = paint(PAPERS, d.front);
  k.at([0, 0, (DESK.z0 + DESK.z1) / 2], () => {
    k.box(w - 0.12, d.h - DESK.top, deep - 0.1, inkOf(d.front));
    for (let i = 0; i < 4; i++) k.at([(i - 1.5) * (w / 4.2), 0.12, deep / 2 - 0.05], () => k.box(w / 4.2 - 0.09, d.h - 0.32, 0.03, { c: mix(front, "#efe2c4", 0.16), print: "hatch" }));
    k.at([0, d.h - DESK.top, 0], () => k.box(w, DESK.top, deep, inkOf(d.top)));
  });
}

/** Whoever lies in it is under the covers from the chest down. */
function bed(k: Kit): void {
  const { x, z, long, deep, high, covers } = BED;
  const [l, r] = [x - long / 2, x + long / 2];
  const wood = inkOf("woodD");
  k.at([x, 0, z], () => { k.box(long, high - 0.2, deep, wood); k.at([0, high - 0.2, 0], () => k.box(long - 0.06, 0.2, deep - 0.04, inkOf("white"))); });
  k.at([l - 0.04, 0, z], () => k.box(0.08, high + 0.62, deep + 0.06, wood));
  k.at([r + 0.03, 0, z], () => k.box(0.06, high + 0.16, deep + 0.06, wood));
  k.at([l + 0.27, high, z], () => k.box(0.44, 0.13, deep * 0.72, inkOf("white"), { taper: 0.86 }));
  const [from, to] = [x + covers + 0.12, r - 0.02];
  const hump: Pt[] = [[from, high - 0.02], [from, high + 0.3], [from + 0.12, high + 0.4], [from + 0.42, high + 0.37], [from + 0.8, high + 0.3], [to - 0.16, high + 0.26], [to, high + 0.12], [to, high - 0.02]];
  k.at([0, 0, z], () => k.card(hump, deep * 0.74, inkOf("accent2"), { line: 0.012, edge: paint(PAPERS, "accent2") }));
  k.at([(from + to) / 2, high - 0.24, z], () => k.box(to - from, 0.27, deep + 0.05, inkOf("accent2D")));
  k.at([from + 0.02, high - 0.24, z], () => k.box(0.16, 0.29, deep + 0.07, inkOf("white")));
}

export function madeRoom(p: MadePlace, one: (fn: (k: Kit) => void, spot: { x: number; z: number; delay?: number }) => Piece, walls: (k: Kit, paper: string, trim: string, floor: string) => void): Piece[] {
  const { back, things, mats, windows } = p;
  const wall = paint(PAPERS, p.wall);
  const ground = paint(PAPERS, p.floor);
  const last = 0.14 + back.length * 0.05;
  return [
    ...(p.outdoor ? (p.floor === "grass" ? [] : [one((k) => { for (let i = 0; i < 5; i++) k.at([0, 0.004, -1.7 + i * 0.8], () => k.box(5.5, 0.03, 0.79, { c: ground, print: "pulp" })); }, { x: 0, z: 0 })])
      : [one((k) => { walls(k, wall, mix(wall, "#4a2b1b", 0.3), ground); for (const w of windows) pane(k, w.x, w.y - w.h / 2, ROOM.wall, w.w, w.h, undefined, SKY); }, { x: 0, z: 0 })]),
    ...mats.map((m, i) => one((k) => k.sheet(m.p, 0.034 + i * 0.004, { ...inkOf(m.c), bare: true }, null), { x: 0, z: 0, delay: 0.08 })),
    ...back.map((solids, i) => one((k) => build(k, solids), { x: 0, z: ROOM.wall, delay: 0.12 + i * 0.05 })),
    ...(p.desk ? [one((k) => desk(k, p.desk!), { x: 0, z: 0, delay: last })] : []), ...(p.people === "lie" ? [one(bed, { x: 0, z: 0, delay: last })] : []),
    ...things.map((t, i) => one((k) => k.at([0, t.at[1], 0], () => build(k, t.solids)), { x: t.at[0], z: t.at[2], delay: last + 0.08 + Math.min(0.4, i * 0.05) })),
  ];
}
