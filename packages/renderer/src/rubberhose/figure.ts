// A 1930s cartoon star: a very big head, a small round body, limbs without bones, white gloves and shoes too large for
// it. It never stops bobbing to the beat. Takes the shared gestures. Feet at (0, 0), 560 tall.
import type { ArmPose } from "../flat/rig";
import { held, mirror, type FigureState } from "../flat/figure";
import { ellipse, limb, xform, type Pt } from "../flat/geom";
import type { Groups } from "../flat/look";
import { wearAt, type Wear as Worn, type WearAt } from "../flat/wear";
import { bar, blob, box, oval, poly, round, type Color, type Shape } from "../flat/shapes";
import { faceShapes, INK, WHITE } from "./face";
import { CY, hardhat, headOf, tophat, type HeadKind } from "./heads";
import { HIP, REACH, SHOULDER } from "./reach";

export type Wear = "shorts" | "dress" | "apron" | "suit" | "coat" | "overalls";
export interface CritterSpec {
  head: HeadKind; c: Color; c2: Color; nose: Color; blush?: Color;
  wear: Wear; cloth: Color; trim: Color; shirt?: Color; shoes: Color;
  hat?: "hardhat" | "tophat"; hatColor?: Color; tie?: Color; glasses?: boolean; monocle?: boolean; lashes?: boolean;
  /** 1 = average */
  width?: number;
  /** drawn on them for one video */
  worn?: Worn;
}

/** bobs per second: the whole film keeps this time, an easy stroll */
export const BEAT = 1.1;
const HOSE = 19;
const NECK = -304;

/** A limb with no bones in it: one easy curve. */
const hose = (a: Pt, via: Pt, b: Pt): Shape => ({ p: limb([a, [a[0] * 0.3 + via[0] * 0.7, a[1] * 0.3 + via[1] * 0.7], [b[0] * 0.3 + via[0] * 0.7, b[1] * 0.3 + via[1] * 0.7], b], HOSE, HOSE, 9), c: INK, line: 0 });

function glove(at: Pt, a: number, kind: ArmPose["kind"]): Shape[] {
  const finger = (r: number, to: number, w = 23): Pt[] => limb([[8, 0], [Math.cos(r) * to * 0.6 + 4, Math.sin(r) * to * 0.66], [Math.cos(r) * to, Math.sin(r) * to]], w);
  const fingers = kind === "open" ? [finger(-0.5, 52), finger(0.06, 57), finger(0.62, 50), finger(-1.45, 40)]
    : kind === "point" ? [finger(-0.06, 70), finger(0.8, 32, 25), finger(-1.35, 36)]
    : kind === "flat" ? [finger(-0.3, 52), finger(0.08, 56), finger(0.46, 49), finger(-1.25, 38)]
    : [finger(-0.42, 33, 27), finger(0.12, 36, 27), finger(0.64, 32, 27), finger(-1.4, 31)];
  const flip = Math.cos(a) < -0.2 ? -1 : 1; // the thumb stays on top, whichever way the hand points
  const put = (p: readonly Pt[]): Pt[] => xform(p.map(([x, y]): Pt => [x, y * flip]), at[0], at[1], a);
  const all = [...fingers, ellipse(9, 0, 30, 28, 24)];
  return [
    ...all.map((p): Shape => ({ p: put(p), c: INK, line: 2 })), // one dark edge round the whole glove
    ...all.map((p): Shape => ({ p: put(p), c: WHITE, line: 0 })),
    ...[-10, 1, 12].map((y): Shape => ({ p: put(limb([[-5, y], [11, y * 1.05]], 4)), c: INK, line: 0 })),
    { p: put(limb([[-22, -17], [-22, 17]], 18)), c: WHITE },
  ];
}

const remap = (p: ArmPose): ArmPose => ({ ...p, el: [p.el[0] * 0.95, p.el[1] * 0.62], hand: REACH.hand(p.hand) });
function arm(p: ArmPose, side: 1 | -1, lift: number, w: number): Shape[] {
  const sh: Pt = [32 * w, SHOULDER - lift * 0.6];
  const el: Pt = [34 * w + p.el[0], SHOULDER + p.el[1]];
  return mirror([hose(sh, el, p.hand), ...glove(p.hand, Math.atan2(p.hand[1] - el[1], p.hand[0] - el[0]), p.kind)], side);
}

function leg(k: 1 | -1, foot: Pt, crouch: number, fwd: number, shoe: Color): Shape[] {
  const [fx, fy] = [foot[0] * fwd * 0.9 + k * 36, foot[1]];
  const hip: Pt = [k * 22, -140 + crouch];
  const toe = foot[0] !== 0 ? fwd : k;
  const knee: Pt = [(hip[0] + fx) / 2 + toe * (crouch * 0.8 + Math.abs(foot[0]) * 0.3 + 7), (hip[1] + fy - 34) / 2];
  const at = (p: readonly Pt[]): Pt[] => p.map(([x, y]) => [fx + toe * x, fy + y] as const);
  return [hose(hip, knee, [fx, fy - 30]), blob(at([[-30, -30], [-12, -46], [16, -46], [46, -50], [76, -32], [78, -8], [60, 3], [-24, 3]]), shoe), { p: at(ellipse(50, -36, 12, 6, 16, 0, Math.PI * 2, 0.35)), c: WHITE, line: 0 }, bar(at([[-28, -4], [74, -4]]), 5, INK)];
}

function body(s: CritterSpec): Shape[] {
  const w = s.width ?? 1;
  const wide = (p: readonly Pt[]): Pt[] => p.map(([x, y]) => [x * w, y] as const);
  const shirt = s.shirt ?? INK;
  const torso = blob(wide([[-24, -300], [24, -300], [38, -262], [49, -204], [40, -156], [-40, -156], [-49, -204], [-38, -262]]), shirt);
  const shorts = blob(wide([[-50, -218], [0, -212], [50, -218], [60, -172], [54, -122], [12, -120], [0, -144], [-12, -120], [-54, -122], [-60, -172]]), s.cloth);
  const stripes = [-282, -256, -230].map((y, i) => bar([[-(26 + i * 8) * w, y], [0, y + 5], [(26 + i * 8) * w, y]], 10, s.trim));
  const pocket = [round(14 * w, -186, 26, 24, 7, s.trim, { line: 0.6 }), bar([[-56 * w, -212], [0, -206], [56 * w, -212]], 5, INK)];
  const skirt = blob(wide([[-32, -232], [32, -232], [66, -166], [94, -118], [62, -104], [32, -116], [0, -102], [-32, -116], [-62, -104], [-94, -118], [-66, -166]]), s.cloth);
  switch (s.wear) {
    case "dress": return [skirt, { ...torso, c: s.cloth, p: blob(wide([[-24, -300], [24, -300], [38, -262], [33, -224], [-33, -224], [-38, -262]]), s.cloth).p }, round(-37 * w, -236, 74 * w, 15, 7, s.trim, { line: 0.6 }), ...[-48, 0, 48].map((x) => oval(x * w, -146, 7, 7, s.trim, { line: 0 }))];
    case "apron": return [torso, shorts, blob(wide([[-26, -276], [26, -276], [40, -216], [56, -176], [52, -108], [0, -100], [-52, -108], [-56, -176], [-40, -216]]), s.trim), round(-24, -176, 48, 34, 10, s.trim, { line: 0.6 })];
    case "overalls": return [torso, shorts, bar([[-24 * w, -246], [-28 * w, -296]], 12, s.cloth, { line: 0.6 }), bar([[24 * w, -246], [28 * w, -296]], 12, s.cloth, { line: 0.6 }), round(-32 * w, -256, 64 * w, 56, 10, s.cloth), ...[-1, 1].map((k) => oval(k * 22 * w, -244, 7, 7, s.trim, { line: 0.6 }))];
    case "coat": return [torso, blob(wide([[-26, -302], [26, -302], [42, -258], [54, -190], [70, -106], [0, -98], [-70, -106], [-54, -190], [-42, -258]]), s.cloth), poly([[-18, -302], [18, -302], [0, -240]], s.trim, { line: 0.6 }), bar([[0, -238], [0, -102]], 5, INK), ...[-206, -166].map((y) => oval(15, y, 6, 6, s.trim, { line: 0.5 }))];
    case "suit": return [shorts, { ...torso, c: s.cloth }, poly([[-20, -300], [20, -300], [0, -214]], WHITE, { line: 0.6 }), poly([[-22, -302], [-2, -212], [-32, -246]], s.cloth, { line: 0.8 }), poly([[22, -302], [2, -212], [32, -246]], s.cloth, { line: 0.8 }), oval(0, -188, 6, 6, s.trim, { line: 0.5 })];
    default: return [torso, ...stripes, shorts, ...pocket];
  }
}

const bow = (c: Color): Shape[] => [...[-1, 1].map((k) => blob([[0, -290], [k * 26, -310], [k * 44, -304], [k * 44, -276], [k * 26, -270]], c)), oval(0, -290, 11, 11, c)];

/** The beat, for somebody at `t` seconds: how low they are, and how far the loose things on top lag behind. */
const bob = (t: number): { dip: number; squash: number; sway: number } => {
  const a = t * Math.PI * BEAT;
  return { dip: 4.5 * (1 + Math.cos(a * 2)), squash: 0.018 * Math.cos(a * 2 - 0.7), sway: 0.1 * Math.sin(a - 0.9) };
};

export function critter(s: CritterSpec, st: FigureState): Groups {
  const { g } = st;
  const side: 1 | -1 = st.facing === -1 ? -1 : 1;
  const turn = st.look ?? st.facing;
  const w = s.width ?? 1;
  const b = bob(st.t ?? 0);
  const crouch = g.crouch * REACH.crouch + b.dip;
  const lift = (p: readonly Pt[]): Pt[] => xform(p.map(([x, y]) => [x, y - HIP] as const), 0, HIP + crouch, g.lean * side);
  const nod = (p: readonly Pt[]): Pt[] => xform(p.map(([x, y]) => [x, y - NECK] as const), g.head.dx * side, NECK + g.head.dy + b.dip * 0.4, g.head.a * side, 1 + b.squash, 1 - b.squash);
  const up = (q: readonly Shape[]): Shape[] => q.map((x) => ({ ...x, p: lift(x.p) }));
  const [main, off] = [remap(g.main), remap(g.off)];
  const arms = { main: arm(main, side, g.lift, w), off: arm(off, -side as 1 | -1, g.lift, w) };
  // things are drawn larger than life, and higher, so that the glove does not hide them
  const thing = (st.holds ? held(st.holds, main, side) : []).map((x) => ({ ...x, p: x.p.map(([px, py]): Pt => [main.hand[0] * side + (px - main.hand[0] * side) * 1.35, main.hand[1] - 18 + (py - main.hand[1]) * 1.35]) }));
  const h = headOf(s.head, s.c, s.c2, turn, b.sway - g.lean * side * 0.5 - g.head.a * side);
  const face = faceShapes(g.face, turn, g.blink, { x: h.face[0], y: h.face[1], k: h.face[2], skin: h.skin, nose: s.nose, blush: s.blush ?? "#f58f7c", lashes: !!s.lashes, glasses: !!s.glasses, monocle: !!s.monocle });
  const hat = s.hat === "hardhat" ? hardhat(s.hatColor ?? "#ffc93c") : s.hat === "tophat" ? tophat(s.hatColor ?? INK, s.trim) : [];
  const { worn } = s;
  const chest: WearAt = { x: 0, y: NECK + 6, kx: 0.5 * w, ky: 0.8 };
  const over = worn?.head.length ? [...wearAt(worn.head, { x: 0, y: h.face[1], kx: 1.18, ky: 0.94 }), ...face] : [];
  return {
    behind: up([...wearAt(worn?.back, chest), ...(g.off.over ? [] : arms.off), ...(g.main.over ? [] : [...arms.main, ...thing])]),
    body: [...leg(-1, g.feet[side === -1 ? 0 : 1], crouch, side, s.shoes), ...leg(1, g.feet[side === 1 ? 0 : 1], crouch, side, s.shoes), ...up([box(-14, NECK - 14, 28, 34, INK, { line: 0 }), ...body(s), ...wearAt(worn?.body, chest)])],
    head: [...h.back, ...h.base, ...face, ...h.top, ...over, ...hat].map((x) => ({ ...x, p: lift(nod(x.p)) })),
    front: up([...(s.tie ? bow(s.tie) : []), ...(g.off.over ? arms.off : []), ...(g.main.over ? [...thing, ...arms.main] : [])]),
  };
}
/** The middle of the face and its size, for what flies round it. */
export const FACE = { y: -CY, r: 122 } as const;
