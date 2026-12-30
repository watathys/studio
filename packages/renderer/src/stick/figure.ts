// A stick person: a round head, one line for everything else, and a single coloured thing to know them by.
// Feet at (0, 0), 560 tall; hands where the shared rig has them.
import { bending, cartoonHead, held, mirror, NECK_Y, SHOULDER_Y, type FigureLook, type FigureSpec, type FigureState } from "../flat/figure";
import { limb, type Pt } from "../flat/geom";
import type { Groups } from "../flat/look";
import type { ArmPose } from "../flat/rig";
import { wearAt, type WearAt } from "../flat/wear";
import { bar, blob, oval, poly, round, type Color, type Shape } from "../flat/shapes";

const PEN = 12; // how thick the body is drawn
const HIP = -214;
const NECK: Pt = [0, NECK_Y + 4];

const stroke = (p: readonly Pt[], ink: Color, w = PEN): Shape => ({ p: limb(p, w, w, 8), c: ink, line: 0 });

function arm(p: ArmPose, side: 1 | -1, lift: number, ink: Color): Shape[] {
  const sh: Pt = [0, SHOULDER_Y + 16 - lift];
  const el: Pt = [(44 + p.el[0]) * 0.86, SHOULDER_Y + 14 + p.el[1]];
  const a = Math.atan2(p.hand[1] - el[1], p.hand[0] - el[0]);
  const finger = (r: number, d: number): Shape => stroke([p.hand, [p.hand[0] + Math.cos(a + r) * d, p.hand[1] + Math.sin(a + r) * d]], ink, 8);
  const fingers = p.kind === "open" ? [finger(-0.7, 27), finger(0, 31), finger(0.7, 27)] : p.kind === "point" ? [finger(0, 44)] : p.kind === "flat" ? [finger(-0.25, 28), finger(-1.2, 18)] : [];
  return mirror([stroke([sh, el, p.hand], ink), ...fingers, oval(p.hand[0], p.hand[1], 10, 10, ink, { line: 0 })], side);
}

function leg(k: 1 | -1, foot: Pt, crouch: number, fwd: number, ink: Color): Shape[] {
  const hip: Pt = [0, HIP + crouch];
  const end: Pt = [k * 36 + foot[0] * fwd, -7 + foot[1]];
  const walks = foot[0] !== 0;
  const short = Math.max(0, 212 - Math.hypot(end[0] - hip[0], end[1] - hip[1]));
  const toe = walks ? fwd : k;
  const knee: Pt = [(hip[0] + end[0]) / 2 + toe * Math.min(46, Math.sqrt(short * 120)), (hip[1] + end[1]) / 2];
  return [stroke([hip, knee, end], ink), stroke([end, [end[0] + toe * 26, end[1] + 1]], ink)];
}

/** What they wear, in their one colour. */
function garment(s: FigureSpec, ink: Color): Shape[] {
  const w = s.width ?? 1;
  switch (s.outfit) {
    case "dress": return [poly([[-14, -400], [14, -400], [78 * w, -150], [-78 * w, -150]], s.top)];
    case "coat": return [poly([[-30 * w, -398], [30 * w, -398], [50 * w, -140], [-50 * w, -140]], s.top), stroke([[0, -390], [0, -146]], ink, 5)];
    case "suit": return [blob([[-34 * w, -398], [34 * w, -398], [38 * w, -214], [-38 * w, -214]], s.top), poly([[-9, -398], [9, -398], [12, -318], [0, -298], [-12, -318]], s.tie ?? ink, { line: 0 })];
    case "vest": return [blob([[-34 * w, -396], [-10, -398], [0, -340], [10, -398], [34 * w, -396], [36 * w, -222], [-36 * w, -222]], s.top)];
    default: return [blob([[-34 * w, -398], [34 * w, -398], [38 * w, -300], [36 * w, -216], [-36 * w, -216], [-38 * w, -300]], s.top)];
  }
}

/** `ink` draws the body; the face has its own, in `look`, because a white head on a dark page keeps dark eyes. */
export function stickParts(s: FigureSpec, look: FigureLook, st: FigureState, ink: Color): Groups {
  const { g } = st;
  const side: 1 | -1 = st.facing === -1 ? -1 : 1;
  const { up, top } = bending(g, side);
  const main = arm(g.main, side, g.lift, ink);
  const off = arm(g.off, side === 1 ? -1 : 1, g.lift, ink);
  const thing = st.holds ? held(st.holds, g.main, side) : [];
  const apron = s.apron ? [round(-30, -330, 60, 150, 10, s.apron), bar([[-26, -326], [-12, -392]], 6, ink), bar([[26, -326], [12, -392]], 6, ink)] : [];
  const scarf = s.scarf ? [blob([[-30, -416], [30, -416], [34, -394], [-34, -394]], s.scarf), poly([[8, -396], [28, -398], [34, -326], [12, -324]], s.scarf)] : [];
  const { worn } = s;
  const chest: WearAt = { x: 0, y: SHOULDER_Y - 6, kx: 0.42 * (s.width ?? 1), ky: 0.9 };
  const h = cartoonHead(s, look, st);
  return {
    behind: up([...wearAt(worn?.back, chest), ...(g.off.over ? [] : off), ...(g.main.over ? [] : [...main, ...thing])]),
    body: [...leg(-1, g.feet[side === -1 ? 0 : 1], g.crouch, side, ink), ...leg(1, g.feet[side === 1 ? 0 : 1], g.crouch, side, ink), ...up([stroke([NECK, [0, HIP]], ink), ...garment(s, ink), ...apron, ...scarf, ...wearAt(worn?.body, chest)])],
    head: top(worn?.head.length ? [...h.shapes, ...wearAt(worn.head, h.at), ...h.face] : h.shapes),
    front: up([...(g.off.over ? off : []), ...(g.main.over ? [...thing, ...main] : [])]),
  };
}
