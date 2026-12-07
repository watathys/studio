// Ported from the Lantern Pro engine: templates/lantern-pro/puppet.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Lantern Pro characters ("puppets"): a new, fully painted 2D cast drawn fresh every frame on a canvas card.
// Replaces toon.ts for hero characters. Design space 600 x 1000 units, soles at y = 975 (same card as rig.ts).
//
// What makes them read as "premium" (measured on the reference, see styles/lantern-pro/ANALYSIS.md):
//  - one consistent ink: near-black plum #17111d, head outline 6.5 % of the head radius, limbs 12 u, hands 17 u balls
//  - every big shape is MODELLED: spherical shading on the head (lit spot + darker terminator + cool bounce under the
//    jaw), cylindrical shading on the torso, a soft cast shadow of the hair on the forehead and of the head on the chest
//  - a real face rig: pupils, upper/lower lids with their own angles, thick tapered brows, a mouth that can be a line,
//    a smirk or an open shape with teeth and tongue, blush, freckles; features slide with the head turn (parallax)
//  - costume detail: fold lines, seams, trims, aprons, sashes, belts, patches - all in the same ink at lower weight
//  - nothing is pure flat colour, nothing is pure black, every fill has a lit and a shaded side

export const INK = "#17111d";
type P2 = [number, number];
const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------------- colour helpers ----------------
const hex = (c: string): [number, number, number] => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
export const mul = (c: string, k: number, kg = k, kb = k) => { const [r, g, b] = hex(c); return toHex(r * k, g * kg, b * kb); };
export const mix = (a: string, b: string, t: number) => { const A = hex(a), B = hex(b); return toHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); };
export const rgba = (c: string, a: number) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; };
/** shaded version of a fill: darker, a little more saturated, pushed toward the ambient colour */
const shadeOf = (c: string, amb: string, k = 0.68) => mix(mul(c, k, k * 0.97, k * 1.02), amb, 0.18);
const liteOf = (c: string, k = 1.1) => mix(c, "#fff4e4", (k - 1) * 1.6);

// ---------------- the cast description ----------------
export type HairStyle = "bowl" | "swept" | "bun" | "bald" | "curly" | "bob" | "spiky" | "long";
export type Hat = null | "cap" | "beret" | "goggles" | "kerchief" | "wreath" | "tophat" | "chef" | "helmet" | "police" | "cowboy" | "santa" | "scrub" | "headband";
export type Look = {
  skin: string;
  hair: { style: HairStyle; col: string };
  hat?: Hat; hatCol?: string;
  /** body: build changes torso width and head size; robe = long garment to the shins */
  build?: "adult" | "stout" | "slim" | "kid";
  coat: string; coatLen?: "tunic" | "robe" | "coat";
  trim?: string; collar?: "round" | "v" | "high" | "lapel"; collarCol?: string;
  apron?: string; sash?: string; belt?: string; buckle?: string; buttons?: string; patches?: boolean; pocket?: boolean;
  pants?: string; shoes?: string;
  moustache?: string; beard?: string; freckles?: number; stubble?: number; blush?: number;
  /** POCARI 2026-11-27: round glasses (frame colour), a surgical mask pulled down under the chin (colour) */
  glasses?: string; mask?: string;
  /** a per-character random seed: freckle layout, hair jags, fold placement */
  seed: number;
};

// ---------------- face / pose parameters ----------------
/** one face state; expressions are presets of this vector, transitions blend it */
export type Face = {
  browL: number; browR: number;        // raise, -1 (down, scowl) .. +1 (way up)
  tiltL: number; tiltR: number;        // inner-end tilt: +1 = inner end up (worried), -1 = inner end down (angry)
  lidT: number;                        // upper lid cover 0 (wide open) .. 1 (shut); 0.4 = the reference's deadpan half lid
  lidB: number;                        // lower lid push 0 .. 1 (squint / cheeks up)
  lidTilt: number;                     // upper lid angle: + = outer end down (sad/sleepy), - = outer end up (sly/angry)
  happy: number;                       // 0..1 eyes become ^ ^ arcs (closed smile eyes)
  pupil: number;                       // pupil size factor (shock < 1 small pinpoints, 1 normal)
  smile: number;                       // -1 frown .. +1 smile (mouth corners)
  open: number;                        // jaw 0..1
  wide: number;                        // mouth width factor 0.6..1.5
  round: number;                       // 0..1 lips rounded (O / U)
  teeth: number;                       // 0..1 upper teeth visible
  asym: number;                        // -1..1 smirk: one corner up
  blush: number;                       // extra blush 0..1
};
export const FACE0: Face = { browL: 0, browR: 0, tiltL: 0, tiltR: 0, lidT: 0.25, lidB: 0, lidTilt: 0, happy: 0, pupil: 1, smile: 0.1, open: 0, wide: 1, round: 0, teeth: 0, asym: 0, blush: 0 };
export const EXPR = {
  neutral: { ...FACE0 },
  deadpan: { ...FACE0, lidT: 0.45, smile: 0.05, browL: -0.1, browR: -0.1 },
  smug: { ...FACE0, lidT: 0.42, lidTilt: -0.25, browL: 0.35, browR: -0.05, tiltL: -0.2, smile: 0.45, asym: 0.6 },
  happy: { ...FACE0, lidT: 0.15, lidB: 0.25, browL: 0.25, browR: 0.25, tiltL: 0.15, tiltR: 0.15, smile: 0.85, blush: 0.4 },
  joy: { ...FACE0, happy: 1, browL: 0.45, browR: 0.45, tiltL: 0.2, tiltR: 0.2, smile: 1, open: 0.45, teeth: 1, wide: 1.25, blush: 0.8 },
  excited: { ...FACE0, lidT: 0.02, browL: 0.6, browR: 0.6, tiltL: 0.1, tiltR: 0.1, smile: 0.8, open: 0.35, teeth: 1, wide: 1.15, pupil: 1.05, blush: 0.5 },
  worried: { ...FACE0, lidT: 0.3, lidTilt: 0.35, browL: 0.25, browR: 0.25, tiltL: 0.85, tiltR: 0.85, smile: -0.35, wide: 0.85 },
  sheepish: { ...FACE0, lidT: 0.35, lidTilt: 0.3, lidB: 0.15, browL: 0.2, browR: 0.35, tiltL: 0.7, tiltR: 0.6, smile: 0.35, asym: -0.45, wide: 0.9, blush: 0.9 },
  sad: { ...FACE0, lidT: 0.5, lidTilt: 0.55, browL: 0.1, browR: 0.1, tiltL: 1, tiltR: 1, smile: -0.7, wide: 0.8 },
  angry: { ...FACE0, lidT: 0.3, lidTilt: -0.45, lidB: 0.2, browL: -0.7, browR: -0.7, tiltL: -1, tiltR: -1, smile: -0.5, wide: 1.1 },
  surprised: { ...FACE0, lidT: 0, browL: 0.95, browR: 0.95, tiltL: 0.25, tiltR: 0.25, pupil: 0.85, smile: 0, open: 0.4, round: 0.8, wide: 0.8 },
  shocked: { ...FACE0, lidT: 0, browL: 1, browR: 1, tiltL: 0.45, tiltR: 0.45, pupil: 0.62, smile: -0.2, open: 0.75, round: 0.5, wide: 0.9 },
  skeptical: { ...FACE0, lidT: 0.42, lidTilt: -0.1, browL: 0.75, browR: -0.45, tiltL: 0.1, tiltR: -0.55, smile: -0.1, asym: -0.5, wide: 0.85 },
  thinking: { ...FACE0, lidT: 0.32, browL: 0.45, browR: -0.15, tiltL: 0.35, tiltR: -0.2, smile: -0.05, asym: 0.4, round: 0.25, wide: 0.75 },
  sly: { ...FACE0, lidT: 0.48, lidTilt: -0.4, browL: -0.15, browR: 0.3, tiltL: -0.45, tiltR: -0.1, smile: 0.55, asym: 0.75 },
  proud: { ...FACE0, lidT: 0.38, lidTilt: 0.05, browL: 0.3, browR: 0.3, smile: 0.7, wide: 1.05, blush: 0.3 },
  amused: { ...FACE0, lidT: 0.3, lidB: 0.35, browL: 0.15, browR: 0.4, tiltL: 0.1, tiltR: 0.25, smile: 0.75, asym: 0.35, blush: 0.5 },
  laugh: { ...FACE0, happy: 1, browL: 0.5, browR: 0.5, tiltL: 0.45, tiltR: 0.45, smile: 1, open: 0.8, teeth: 1, wide: 1.2, blush: 1 },
} satisfies Record<string, Face>;
export type ExprName = keyof typeof EXPR;
export const blendFace = (a: Face, b: Face, t: number): Face => {
  const o = { ...a } as Record<string, number>;
  for (const k of Object.keys(a)) o[k] = lerp((a as Record<string, number>)[k]!, (b as Record<string, number>)[k]!, t);
  return o as Face;
};

/** one arm: sh = shoulder swing (deg, 0 = hanging, + = out/up away from the body), el = elbow bend (deg, + = forearm
 *  folds up toward the front), fw = toward camera 0..1 (foreshortening for pointing at the lens), hand: ball | open | point */
export type Arm = { sh: number; el: number; fw?: number; len?: number; hand?: "ball" | "open" | "point" | "fist"; prop?: (g: CanvasRenderingContext2D, x: number, y: number, ang: number) => void;
  /** SANTA 2026-11-25: draw this arm (and its prop) OVER the head, e.g. a bottle at the lips in front of a beard */
  front?: boolean };
export type Pose = {
  face: Face;
  blink: number;                       // 0..1 extra lid close
  look: [number, number];              // pupil offset -1..1 (x screen, y down)
  turn: number;                        // head turn -1 (looks screen left) .. 1 (screen right): features + hair slide
  headRoll: number;                    // deg about the neck
  headBob: number;                     // units, + = down
  headSquash: number;                  // + = squashed (wider, shorter), - = stretched
  bodyLean: number;                    // deg about the hips (+ = top moves screen right)
  bodyBob: number;                     // units, + = down (knees give)
  bodySquash: number;
  breath: number;                      // -1..1
  hairLag: number;                     // deg, hair/hat follow-through relative to the head
  hemLag: number;                      // units, robe hem swing
  arms: [Arm, Arm];                    // [screen-left arm, screen-right arm]
  hipShift: number;                    // units, weight shift (+ = screen right)
  /** LEGSHAKE 2026-12-02: skip the standing legs (a seated legs card is drawn in front instead) */
  noLegs?: boolean;
  talkGlow?: number;
};
export const POSE0: Pose = {
  face: FACE0, blink: 0, look: [0, 0], turn: 0, headRoll: 0, headBob: 0, headSquash: 0, bodyLean: 0, bodyBob: 0, bodySquash: 0,
  breath: 0, hairLag: 0, hemLag: 0, arms: [{ sh: 9, el: 8 }, { sh: 9, el: 8 }], hipShift: 0,
};

export type Lighting = {
  light: number;                       // canvas angle the key light comes FROM (rad); -120 deg = upper left
  amb: string;                         // ambient / bounce colour (shadow side tint)
  rim?: string; rimK?: number;         // rim colour + strength on the edge facing the light
};

// ---------------- geometry ----------------
const BUILD = {
  adult: { R: 150, headY: 262, shW: 100, hemW: 128, hipY: 790, footY: 966, legX: 40, armL: 150, foreL: 140 },
  slim: { R: 146, headY: 262, shW: 86, hemW: 108, hipY: 792, footY: 966, legX: 34, armL: 152, foreL: 142 },
  stout: { R: 152, headY: 268, shW: 120, hemW: 158, hipY: 790, footY: 966, legX: 50, armL: 146, foreL: 136 },
  kid: { R: 158, headY: 330, shW: 84, hemW: 104, hipY: 820, footY: 966, legX: 34, armL: 122, foreL: 112 },
};

/** superellipse head outline, jaw a touch wider than the crown, around (0, 0) */
const headPts = (R: number, sq: number, seed: number, n = 96): P2[] => {
  const out: P2[] = [];
  const e = 2.25, bulge = 0.03 * (rnd(seed, 1) - 0.5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / e), y = Math.sign(s) * Math.pow(Math.abs(s), 2 / e);
    const jaw = 1 + 0.045 * Math.max(0, s) - 0.02 * Math.max(0, -s);
    out.push([x * R * jaw * (1 + sq * 0.5) * (1 + bulge * c), y * R * 0.97 * (1 - sq)]);
  }
  return out;
};
const pathOf = (g: CanvasRenderingContext2D, pts: P2[], close = true) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
/** smooth closed path through points (Catmull-Rom -> Bezier) */
const smoothPath = (g: CanvasRenderingContext2D, p: P2[], close = true) => {
  const n = p.length; g.beginPath(); g.moveTo(p[0]![0], p[0]![1]);
  const N = close ? n : n - 1;
  for (let i = 0; i < N; i++) {
    const p0 = p[(i - 1 + n) % n]!, p1 = p[i]!, p2 = p[(i + 1) % n]!, p3 = p[(i + 2) % n]!;
    const q0 = !close && i === 0 ? p1 : p0, q3 = !close && i === n - 2 ? p2 : p3;
    g.bezierCurveTo(p1[0] + (p2[0] - q0[0]) / 6, p1[1] + (p2[1] - q0[1]) / 6, p2[0] - (q3[0] - p1[0]) / 6, p2[1] - (q3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (close) g.closePath();
};
const inkStroke = (g: CanvasRenderingContext2D, w: number, col = INK) => { g.lineWidth = w; g.strokeStyle = col; g.lineJoin = "round"; g.lineCap = "round"; g.stroke(); };
/** a tapered stroke (brush line): thick in the middle, thin at the ends */
const taper = (g: CanvasRenderingContext2D, pts: P2[], w0: number, w1: number, col = INK) => {
  const L: P2[] = [], Rr: P2[] = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(n - 1, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const u = i / (n - 1), w = lerp(w0, w1, Math.sin(Math.PI * u)) / 2;
    L.push([pts[i]![0] - (dy / d) * w, pts[i]![1] + (dx / d) * w]); Rr.push([pts[i]![0] + (dy / d) * w, pts[i]![1] - (dx / d) * w]);
  }
  g.beginPath(); [...L, ...Rr.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = col; g.fill();
};
const quad = (a: P2, c: P2, b: P2, n = 14): P2[] => { const o: P2[] = []; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; o.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]); } return o; };

// ---------------- drawing ----------------
export function drawPuppet(g: CanvasRenderingContext2D, L: Look, P: Pose, Lt: Lighting) {
  const B = BUILD[L.build ?? "adult"];
  const lx = Math.cos(Lt.light), ly = Math.sin(Lt.light);         // direction TO the light (canvas)
  const amb = Lt.amb;
  const hipX = 300 + P.hipShift, hipY = B.hipY + P.bodyBob * 0.4;
  // ---- long / bob hair hangs BEHIND the body: drawn first so the torso and arms cover it ----
  if (L.hair.style === "long" || L.hair.style === "bob") {
    const nY = B.headY + B.R * 0.86 - P.bodyBob * 0.6, nX = hipX + Math.sin((P.bodyLean * Math.PI) / 180) * (B.hipY - nY);
    g.save(); g.translate(nX, nY + P.headBob); g.rotate(((P.headRoll + P.bodyLean) * Math.PI) / 180); g.translate(0, -B.R * 0.86);
    hairBack(g, L, B.R, P, P.turn * B.R * 0.2); g.restore();
  }
  // ---- legs (static feet; the hips carry the weight shift and the knees take the bob) ----
  const pants = L.pants ?? "#3b3646", shoes = L.shoes ?? "#3a2a24";
  if (!P.noLegs) for (const sd of [-1, 1]) {
    const fx = 300 + sd * B.legX * 1.05, fy = B.footY;
    const kx = lerp(hipX + sd * B.legX, fx, 0.5) + sd * P.bodyBob * 0.25, ky = lerp(hipY, fy, 0.5);
    g.beginPath(); g.moveTo(hipX + sd * B.legX * 0.9, hipY - 10); g.quadraticCurveTo(kx, ky, fx, fy - 6);
    inkStroke(g, 15, INK); g.lineWidth = 5; g.strokeStyle = mix(pants, INK, 0.3); g.stroke();
    // shoe: small rounded wedge pointing out
    g.beginPath(); g.ellipse(fx + sd * 12, fy, 27, 13, 0, 0, TAU); g.fillStyle = shoes; g.fill(); inkStroke(g, 7);
    g.beginPath(); g.ellipse(fx + sd * 8, fy - 5, 12, 4, 0, 0, TAU); g.fillStyle = rgba("#ffffff", 0.18); g.fill();
  }
  // ---- torso (rotates/squashes about the hips) ----
  g.save();
  g.translate(hipX, hipY); g.rotate((P.bodyLean * Math.PI) / 180);
  const bsq = P.bodySquash + P.breath * 0.006;
  g.scale(1 + bsq * 0.55, 1 - bsq);
  g.translate(-300, -B.hipY);
  const neckY = B.headY + B.R * 0.86 - P.bodyBob * 0.6;
  const top = neckY - 6, shW = B.shW * (1 + P.breath * 0.006), hemW = B.hemW, len = L.coatLen ?? "tunic";
  const hemY = len === "robe" ? B.footY - 52 : len === "coat" ? B.hipY + 70 : B.hipY + 12;
  const sway = P.hemLag;
  const torso: P2[] = [
    [300 - shW * 0.55, top + 4], [300 - shW * 0.92, top + 22], [300 - shW, top + 70],
    [300 - lerp(shW, hemW, 0.55), lerp(top, hemY, 0.55)], [300 - hemW + sway, hemY - 6],
    [300 - hemW * 0.5 + sway, hemY + 5], [300 + sway * 0.6, hemY + 8], [300 + hemW * 0.5 + sway, hemY + 5], [300 + hemW + sway, hemY - 6],
    [300 + lerp(shW, hemW, 0.55), lerp(top, hemY, 0.55)], [300 + shW, top + 70], [300 + shW * 0.92, top + 22], [300 + shW * 0.55, top + 4],
  ];
  const coat = L.coat, coatS = shadeOf(coat, amb), coatL = liteOf(coat, 1.12);
  smoothPath(g, torso);
  const gx = g.createLinearGradient(300 + lx * hemW, 0, 300 - lx * hemW, 0);
  gx.addColorStop(0, coatL); gx.addColorStop(0.42, coat); gx.addColorStop(0.78, mix(coat, coatS, 0.7)); gx.addColorStop(1, coatS);
  g.fillStyle = gx; g.fill();
  g.save(); g.clip();
  // vertical falloff: darker toward the hem (ambient occlusion from the legs / floor), cast shadow of the head on the chest
  const gy = g.createLinearGradient(0, top, 0, hemY);
  gy.addColorStop(0, rgba(amb, 0)); gy.addColorStop(0.7, rgba(amb, 0.05)); gy.addColorStop(1, rgba(INK, 0.22)); g.fillStyle = gy; g.fillRect(0, top - 20, 600, hemY - top + 40);
  const cs = g.createRadialGradient(300 - lx * 30, top + 18, 10, 300 - lx * 30, top + 18, B.R * 0.95);
  cs.addColorStop(0, rgba(INK, 0.32)); cs.addColorStop(0.55, rgba(INK, 0.12)); cs.addColorStop(1, rgba(INK, 0)); g.fillStyle = cs; g.fillRect(0, top - 40, 600, B.R * 1.3);
  // costume layers
  costume(g, L, B, top, hemY, shW, hemW, sway, lx, amb);
  // fold lines: two long soft folds from the shoulders, a short one at the waist
  g.globalAlpha = 0.33;
  for (const sd of [-1, 1]) {
    const x0 = 300 + sd * shW * 0.55, k = rnd(L.seed, sd + 3);
    taper(g, quad([x0, top + 50], [x0 + sd * 10 + 14 * (k - 0.5), lerp(top, hemY, 0.45)], [300 + sd * hemW * (0.55 + 0.15 * k) + sway * 0.5, hemY - 14]), 1, 5.5, INK);
  }
  taper(g, quad([300 - hemW * 0.18 + sway * 0.3, hemY - 70], [300 - hemW * 0.12, hemY - 30], [300 - hemW * 0.2 + sway, hemY - 2]), 1, 4, INK);
  g.globalAlpha = 1;
  g.restore();
  smoothPath(g, torso); inkStroke(g, 12);
  if (Lt.rim && (Lt.rimK ?? 0) > 0) rimEdge(g, torso, lx, ly, Lt.rim, Lt.rimK!, 7);
  // ---- arms (from the shoulders, over the torso) ----
  const shY = top + 40;
  const drawArm = (sd: -1 | 1) => {
    const A = P.arms[sd < 0 ? 0 : 1];
    const sx = 300 + sd * (shW - 10), a1 = ((A.sh) * Math.PI) / 180, a2 = ((A.sh + A.el) * Math.PI) / 180;
    const fs = (1 - 0.45 * (A.fw ?? 0)) * (A.len ?? 1);
    const ex = sx + sd * Math.sin(a1) * B.armL * fs, ey = shY + Math.cos(a1) * B.armL * fs;
    const hx = ex + sd * Math.sin(a2) * B.foreL * fs, hy = ey + Math.cos(a2) * B.foreL * fs;
    const mid: P2 = [ex, ey];
    g.beginPath(); g.moveTo(sx, shY); g.quadraticCurveTo(lerp(sx, ex, 0.5) + sd * 4, lerp(shY, ey, 0.5), mid[0], mid[1]); g.quadraticCurveTo(lerp(ex, hx, 0.5), lerp(ey, hy, 0.5) + 2, hx, hy);
    inkStroke(g, 12);
    if (A.prop) { g.save(); A.prop(g, hx, hy, Math.atan2(hy - ey, hx - ex)); g.restore(); }
    hand(g, hx, hy, A.hand ?? "ball", Math.atan2(hy - ey, hx - ex), sd, lx, ly);
  };
  for (const sd of [-1, 1] as const) if (!P.arms[sd < 0 ? 0 : 1].front) drawArm(sd);
  const torsoT = g.getTransform();
  g.restore();
  // ---- head (pivots at the neck) ----
  const neckX = hipX + Math.sin((P.bodyLean * Math.PI) / 180) * (B.hipY - neckY);
  g.save();
  g.translate(neckX, neckY + P.headBob);
  g.rotate(((P.headRoll + P.bodyLean) * Math.PI) / 180);
  const hc: P2 = [0, -B.R * 0.86];
  head(g, L, P, B.R, hc, lx, ly, amb, Lt);
  g.restore();
  // ---- front arms (over the head) ----
  if (P.arms[0].front || P.arms[1].front) { g.save(); g.setTransform(torsoT); for (const sd of [-1, 1] as const) if (P.arms[sd < 0 ? 0 : 1].front) drawArm(sd); g.restore(); }
}

function costume(g: CanvasRenderingContext2D, L: Look, B: typeof BUILD.adult, top: number, hemY: number, shW: number, hemW: number, sway: number, lx: number, amb: string) {
  // collar
  if (L.collar) {
    const cc = L.collarCol ?? mix(L.coat, "#ffffff", 0.55);
    g.beginPath();
    if (L.collar === "v" || L.collar === "lapel") { g.moveTo(300 - shW * 0.45, top + 2); g.lineTo(300, top + (L.collar === "lapel" ? 150 : 95)); g.lineTo(300 + shW * 0.45, top + 2); g.closePath(); }
    else if (L.collar === "high") { g.ellipse(300, top + 6, shW * 0.5, 30, 0, 0, TAU); }
    else { g.ellipse(300, top + 4, shW * 0.5, 24, 0, 0, Math.PI); }
    g.fillStyle = cc; g.fill(); inkStroke(g, 6);
    if (L.collar === "lapel") for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(300 + sd * shW * 0.45, top + 2); g.lineTo(300 + sd * shW * 0.7, top + 60); g.lineTo(300 + sd * 14, top + 150); inkStroke(g, 6); }
  }
  // sash across the chest (screen left shoulder to right hip)
  if (L.sash) {
    const s0: P2 = [300 - shW * 0.75, top + 20], s1: P2 = [300 + hemW * 0.85 + sway, hemY - 90];
    g.beginPath(); g.moveTo(s0[0], s0[1]); g.lineTo(s0[0] + 46, s0[1] - 6); g.lineTo(s1[0] + 18, s1[1] + 12); g.lineTo(s1[0] - 22, s1[1] + 22); g.closePath();
    const sg = g.createLinearGradient(s0[0], s0[1], s1[0], s1[1]); sg.addColorStop(0, liteOf(L.sash, 1.12)); sg.addColorStop(1, shadeOf(L.sash, amb, 0.8)); g.fillStyle = sg; g.fill(); inkStroke(g, 6);
    g.globalAlpha = 0.35; taper(g, quad([s0[0] + 20, s0[1] + 8], [lerp(s0[0], s1[0], 0.5) + 6, lerp(s0[1], s1[1], 0.5)], [s1[0] - 4, s1[1] + 14]), 1, 4); g.globalAlpha = 1;
  }
  // apron: bib + skirt with a pocket and stitched patch
  if (L.apron) {
    const a = L.apron, aS = shadeOf(a, amb, 0.78), y0 = top + 70, y1 = hemY - 10, w0 = shW * 0.62, w1 = hemW * 0.78;
    const pts: P2[] = [[300 - w0, y0], [300 + w0, y0], [300 + w0, y0 + 120], [300 + w1 + sway * 0.7, y1], [300 - w1 + sway * 0.7, y1], [300 - w0, y0 + 120]];
    g.beginPath(); pathOf(g, pts);
    const ag = g.createLinearGradient(300 + lx * w1, 0, 300 - lx * w1, 0); ag.addColorStop(0, liteOf(a, 1.08)); ag.addColorStop(0.55, a); ag.addColorStop(1, aS); g.fillStyle = ag; g.fill(); inkStroke(g, 7);
    // straps
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(300 + sd * w0 * 0.85, y0); g.lineTo(300 + sd * shW * 0.42, top + 6); inkStroke(g, 10); g.strokeStyle = a; g.lineWidth = 4; g.stroke(); }
    // pocket + patch + stitch
    g.beginPath(); g.rect(300 - 42 + sway * 0.4, y0 + 160, 84, 58); g.fillStyle = mix(a, "#8a6a4a", 0.25); g.fill(); inkStroke(g, 5);
    if (L.patches !== false) { g.beginPath(); g.rect(300 - w1 * 0.62 + sway * 0.6, y1 - 74, 40, 32); g.fillStyle = mix(a, "#5a3a2a", 0.35); g.fill(); inkStroke(g, 4);
      g.setLineDash([5, 6]); g.beginPath(); g.rect(300 - w1 * 0.62 + 5 + sway * 0.6, y1 - 69, 30, 22); g.lineWidth = 2; g.strokeStyle = rgba("#f4e6c8", 0.6); g.stroke(); g.setLineDash([]); }
    g.globalAlpha = 0.28; taper(g, quad([300 + 20, y0 + 130], [300 + 30, (y0 + y1) / 2 + 40], [300 + 40 + sway, y1 - 4]), 1, 4); g.globalAlpha = 1;
  }
  // belt with buckle
  if (L.belt) {
    const by = len(L) === "robe" ? B.hipY - 120 : B.hipY - 40, w = lerp(shW, hemW, (by - top) / (hemY - top)) + 2;
    g.beginPath(); g.rect(300 - w, by - 14, 2 * w, 28); g.fillStyle = L.belt; g.fill(); inkStroke(g, 6);
    if (L.buckle) { g.beginPath(); g.roundRect(300 - 20, by - 18, 40, 36, 6); g.fillStyle = L.buckle; g.fill(); inkStroke(g, 5); g.beginPath(); g.roundRect(300 - 10, by - 8, 20, 16, 3); g.fillStyle = mul(L.buckle, 0.6); g.fill(); }
  }
  // buttons down the front
  if (L.buttons && !L.apron) for (let i = 0; i < 4; i++) { const y = top + 70 + i * 55; g.beginPath(); g.arc(300 + 4, y, 8, 0, TAU); g.fillStyle = L.buttons; g.fill(); inkStroke(g, 3.5); }
  // trim along the hem
  if (L.trim) { g.beginPath(); g.moveTo(300 - hemW + sway, hemY - 18); g.quadraticCurveTo(300 + sway * 0.6, hemY - 4, 300 + hemW + sway, hemY - 18); inkStroke(g, 12, INK); g.lineWidth = 7; g.strokeStyle = L.trim; g.stroke(); }
}
const len = (L: Look) => L.coatLen ?? "tunic";

function hand(g: CanvasRenderingContext2D, x: number, y: number, kind: Arm["hand"], ang: number, sd: number, lx: number, ly: number) {
  g.save(); g.translate(x, y);
  if (kind === "open") {
    // a small mitten: palm + thumb, ink filled with a lighter core so it reads as a hand, not a blob
    g.rotate(ang - Math.PI / 2);
    g.beginPath(); g.ellipse(0, 10, 16, 22, 0, 0, TAU); g.fillStyle = INK; g.fill();
    g.beginPath(); g.ellipse(sd * 15, 2, 7, 13, sd * 0.7, 0, TAU); g.fill();
  } else if (kind === "point") {
    g.rotate(ang - Math.PI / 2);
    g.beginPath(); g.arc(0, 0, 17, 0, TAU); g.fillStyle = INK; g.fill();
    g.beginPath(); g.roundRect(-5, 0, 10, 40, 5); g.fill();
  } else {
    g.beginPath(); g.arc(0, 0, kind === "fist" ? 19 : 17, 0, TAU); g.fillStyle = INK; g.fill();
  }
  // tiny specular so hands read as round
  g.beginPath(); g.arc(lx * 6, ly * 6, 5, 0, TAU); g.fillStyle = "rgba(255,255,255,0.16)"; g.fill();
  g.restore();
}

/** thin light band just inside the edge that faces the light */
function rimEdge(g: CanvasRenderingContext2D, pts: P2[], lx: number, ly: number, col: string, k: number, w: number) {
  let cx = 0, cy = 0; pts.forEach(([x, y]) => { cx += x; cy += y; }); cx /= pts.length; cy /= pts.length;
  let ext = 0; pts.forEach(([x, y]) => { ext = Math.max(ext, (x - cx) * lx + (y - cy) * ly); });
  g.save(); smoothPath(g, pts); g.clip();
  const rg = g.createLinearGradient(cx + lx * ext, cy + ly * ext, cx + lx * ext * 0.55, cy + ly * ext * 0.55);
  rg.addColorStop(0, rgba(col, 0.55 * k)); rg.addColorStop(1, rgba(col, 0));
  smoothPath(g, pts); g.lineWidth = w * 3; g.strokeStyle = rg; g.stroke();
  g.restore();
}

function head(g: CanvasRenderingContext2D, L: Look, P: Pose, R: number, c: P2, lx: number, ly: number, amb: string, Lt: Lighting) {
  const F = P.face, seed = L.seed;
  g.save(); g.translate(c[0], c[1]);
  const sq = P.headSquash;
  const pts = headPts(R, sq, seed);
  const tx = P.turn * R * 0.2;                                 // feature slide (parallax)
  // hair behind the head (bun only; long / bob hair is drawn behind the body in drawPuppet)
  if (L.hair.style === "bun") hairBack(g, L, R, P, tx);
  // ---- skin with spherical shading ----
  const skin = L.skin, skinS = shadeOf(skin, amb, 0.7), skinL = liteOf(skin, 1.1);
  pathOf(g, pts); g.fillStyle = skin; g.fill();
  g.save(); pathOf(g, pts); g.clip();
  const hl = g.createRadialGradient(lx * R * 0.38 + tx * 0.5, ly * R * 0.32 - R * 0.05, R * 0.05, lx * R * 0.2, ly * R * 0.2, R * 1.25);
  hl.addColorStop(0, skinL); hl.addColorStop(0.45, skin); hl.addColorStop(0.82, mix(skin, skinS, 0.65)); hl.addColorStop(1, skinS);
  g.fillStyle = hl; g.fillRect(-R * 1.3, -R * 1.3, R * 2.6, R * 2.6);
  // bounce light under the jaw (cool, from the clothes/floor), and a warm subsurface edge
  const bo = g.createLinearGradient(0, R * 0.55, 0, R * 1.0); bo.addColorStop(0, rgba(amb, 0)); bo.addColorStop(1, rgba(mix(amb, "#ffffff", 0.25), 0.22)); g.fillStyle = bo; g.fillRect(-R * 1.2, R * 0.5, R * 2.4, R * 0.6);
  // hair shadow on the forehead
  if (L.hair.style !== "bald" || L.hat) {
    g.save(); g.translate(-lx * 6, R * 0.07); g.filter = `blur(${(R * 0.06).toFixed(1)}px)`; hairFront(g, L, R, P, tx, rgba(mix(skinS, INK, 0.25), 0.55), true); g.restore();
  }
  // blush, freckles, stubble
  const bl = 0.32 + 0.45 * F.blush + (L.blush ?? 0) * 0.3;
  for (const sd of [-1, 1]) {
    const bx = sd * R * 0.54 + tx * (1 + sd * 0.15), by = R * 0.32 - F.lidB * R * 0.04;
    const rg = g.createRadialGradient(bx, by, 1, bx, by, R * 0.22); rg.addColorStop(0, `rgba(240,110,110,${bl.toFixed(2)})`); rg.addColorStop(1, "rgba(240,110,110,0)");
    g.fillStyle = rg; g.fillRect(bx - R * 0.3, by - R * 0.3, R * 0.6, R * 0.6);
  }
  const nose = g.createRadialGradient(tx * 1.15, R * 0.27, 1, tx * 1.15, R * 0.27, R * 0.11); nose.addColorStop(0, "rgba(235,120,120,0.35)"); nose.addColorStop(1, "rgba(235,120,120,0)");
  g.fillStyle = nose; g.fillRect(tx - R * 0.2, 0, R * 0.4, R * 0.35);
  const fr = L.freckles ?? 0;
  for (let i = 0; i < 22 * fr; i++) {
    const sd = i % 2 ? 1 : -1, a = rnd(seed, 40 + i) * TAU, rr = Math.sqrt(rnd(seed, 80 + i)) * R * 0.16;
    g.beginPath(); g.arc(sd * R * 0.52 + tx * (1 + sd * 0.15) + Math.cos(a) * rr, R * 0.3 + Math.sin(a) * rr * 0.7, R * (0.012 + 0.008 * rnd(seed, 120 + i)), 0, TAU);
    g.fillStyle = rgba(mix(skin, "#a0502a", 0.65), 0.75); g.fill();
  }
  const st = L.stubble ?? 0;
  for (let i = 0; i < 70 * st; i++) {
    const u = rnd(seed, 200 + i) * 2 - 1, v = rnd(seed, 300 + i);
    const x = u * R * 0.62 + tx, y = R * (0.4 + 0.38 * v) * (1 - 0.35 * u * u);
    g.beginPath(); g.arc(x, y, R * 0.009, 0, TAU); g.fillStyle = rgba(mix(skinS, INK, 0.45), 0.6); g.fill();
  }
  g.restore();
  // ---- features ----
  eyes(g, F, P, R, tx, skin, skinS);
  if (L.moustache && !L.beard) moustache(g, L.moustache, R, tx, F);
  if (!L.beard) mouth(g, F, R, tx, L);
  // ---- outline ----
  pathOf(g, pts); inkStroke(g, R * 0.07);
  // SANTA 2026-11-24: a full white beard over the jaw, then the moustache + mouth on top of it
  if (L.beard) { beard(g, L.beard, R, tx, F, lx, ly, amb, L.seed); mouth(g, F, R, tx, L); moustache(g, L.moustache ?? L.beard, R * 1.25, tx, F, R); }
  if (L.mask) chinMask(g, L.mask, R, tx, amb);
  if (L.glasses) glasses(g, L.glasses, R, tx, F, P);
  // ---- front hair, brows on top of the fringe edge, hat ----
  hairFront(g, L, R, P, tx, null, false);
  brows(g, F, R, tx, L);
  if (L.hat) hat(g, L, R, P, tx, lx, ly, amb);
  if (Lt.rim && (Lt.rimK ?? 0) > 0) {
    g.save(); pathOf(g, pts); g.clip();
    const rg = g.createLinearGradient(lx * R, ly * R, -lx * R * 0.2, -ly * R * 0.2); rg.addColorStop(0, rgba(Lt.rim, 0.5 * Lt.rimK!)); rg.addColorStop(0.18, rgba(Lt.rim, 0));
    pathOf(g, pts); g.lineWidth = R * 0.2; g.strokeStyle = rg; g.stroke(); g.restore();
  }
  g.restore();
}

function eyes(g: CanvasRenderingContext2D, F: Face, P: Pose, R: number, tx: number, skin: string, skinS: string) {
  const ey = R * 0.05, ew = R * 0.092, eh = R * 0.13;
  for (const sd of [-1, 1]) {
    // far eye (opposite the turn) is narrower and closer to the centre
    const far = P.turn * sd < 0 ? Math.abs(P.turn) : 0, near = P.turn * sd > 0 ? Math.abs(P.turn) : 0;
    const ex = sd * R * 0.36 * (1 - 0.18 * far + 0.04 * near) + tx;
    const sx = 1 - 0.28 * far;
    const shut = clamp(F.lidT + P.blink * (1 - F.lidT) + (F.happy > 0.5 ? 1 : 0), 0, 1);
    if (F.happy > 0.02) {
      // ^ ^ happy arcs, ink, thick in the middle
      const a = F.happy;
      g.globalAlpha = clamp(a * 1.6 - 0.2, 0, 1);
      taper(g, quad([ex - ew * 1.35 * sx, ey + eh * 0.35], [ex, ey - eh * 1.15], [ex + ew * 1.35 * sx, ey + eh * 0.35]), 2, R * 0.065);
      g.globalAlpha = 1;
      if (a > 0.5) continue;
    }
    const lidTiltS = F.lidTilt * sd;                          // + = outer end lower
    const pw = ew * F.pupil * sx, ph = eh * F.pupil;
    const px = ex + P.look[0] * ew * 0.75, py = ey + P.look[1] * eh * 0.4;
    // lid line height at the eye centre and its tilt
    const lidY = ey - eh * 1.05 + shut * eh * 2.1, tiltY = lidTiltS * eh * 0.55;
    const botY = ey + eh * 1.05 - F.lidB * eh * 0.9;
    g.save();
    // clip to the open eye region between the lids
    g.beginPath(); g.moveTo(ex - ew * 2, lidY - tiltY * 1.6); g.lineTo(ex + ew * 2, lidY + tiltY * 1.6); g.lineTo(ex + ew * 2, botY); g.lineTo(ex - ew * 2, botY); g.closePath(); g.clip();
    g.beginPath(); g.ellipse(px, py, pw, ph, 0, 0, TAU); g.fillStyle = INK; g.fill();
    g.restore();
    // upper lid: a thick ink line across the eye whenever the lid covers part of it (reference "deadpan" lid)
    if (shut > 0.08 && shut < 0.97) {
      const w = ew * 1.55 * sx;
      taper(g, quad([ex - w, lidY - tiltY * 1.25], [ex, lidY - eh * 0.12 * (1 - shut)], [ex + w, lidY + tiltY * 1.25]), R * 0.025, R * 0.05);
    } else if (shut >= 0.97) {
      // closed: a soft downward arc
      const w = ew * 1.4 * sx;
      taper(g, quad([ex - w, ey + eh * 0.05 - tiltY], [ex, ey + eh * 0.45], [ex + w, ey + eh * 0.05 + tiltY]), 2, R * 0.05);
    }
    if (F.lidB > 0.15 && shut < 0.97) {
      const w = ew * 1.2 * sx; g.globalAlpha = clamp((F.lidB - 0.15) * 2.5, 0, 1);
      taper(g, quad([ex - w, botY + eh * 0.05], [ex, botY - eh * 0.25], [ex + w, botY + eh * 0.05]), 1, R * 0.03); g.globalAlpha = 1;
    }
  }
  void skin; void skinS;
}

function brows(g: CanvasRenderingContext2D, F: Face, R: number, tx: number, L: Look) {
  const col = L.hair.style === "bald" ? mix(L.hair.col, INK, 0.5) : mix(L.hair.col, INK, 0.75);
  for (const sd of [-1, 1]) {
    const raise = sd < 0 ? F.browL : F.browR, tilt = sd < 0 ? F.tiltL : F.tiltR;
    const cx = sd * R * 0.37 + tx * 1.1, cy = -R * 0.17 - raise * R * 0.085;
    const hw = R * 0.19;
    const inner: P2 = [cx - sd * hw, cy - tilt * R * 0.09], outer: P2 = [cx + sd * hw, cy + tilt * R * 0.045 + Math.max(0, -raise) * R * 0.02];
    const arch: P2 = [cx + sd * hw * 0.15, cy - R * (0.05 + 0.03 * Math.max(0, raise)) - tilt * R * 0.02];
    taper(g, quad(inner, arch, outer), R * 0.03, R * 0.085, col);
  }
}

function mouth(g: CanvasRenderingContext2D, F: Face, R: number, tx: number, L: Look) {
  const mx = tx * 1.2, my = R * 0.47, w = R * 0.15 * F.wide * (1 - 0.35 * F.round);
  const s = F.smile, a = F.asym;
  const lc: P2 = [mx - w, my - s * R * 0.06 - a * R * 0.05], rc: P2 = [mx + w, my - s * R * 0.06 + a * R * 0.05];
  const open = F.open * R * 0.22;
  if (open < R * 0.015) {
    // closed: a curved brush line, corners curl on a smirk
    taper(g, quad(lc, [mx, my + s * R * 0.07], rc), R * 0.02, R * 0.042);
    if (Math.abs(a) > 0.25) { const c = a > 0 ? rc : lc, k = Math.sign(a) || 1; taper(g, quad([c[0] - k * R * 0.02, c[1] + R * 0.01], [c[0] + k * R * 0.01, c[1] - R * 0.005], [c[0] + k * R * 0.025, c[1] - R * 0.03]), 1, R * 0.028); }
    return;
  }
  // open: top lip curve and a deeper bottom curve; rounded lips make an O
  const topY = my - s * R * 0.02 - open * 0.15, botY = my + open * (0.85 + 0.15 * s);
  const ro = F.round;
  g.beginPath();
  g.moveTo(lc[0], lc[1]);
  g.quadraticCurveTo(mx, lerp(topY - R * 0.02, topY - open * 0.35, ro), rc[0], rc[1]);
  g.quadraticCurveTo(lerp(mx + w * 0.9, mx + w * 1.1, ro), lerp(botY, (topY + botY) / 2 + open * 0.1, ro) , mx, botY + open * (0.2 + 0.25 * Math.max(0, s)));
  g.quadraticCurveTo(lerp(mx - w * 0.9, mx - w * 1.1, ro), lerp(botY, (topY + botY) / 2 + open * 0.1, ro), lc[0], lc[1]);
  g.closePath();
  g.fillStyle = "#5c1a26"; g.fill();
  g.save(); g.clip();
  // tongue
  g.beginPath(); g.ellipse(mx + w * 0.1, botY + open * 0.45, w * 0.75, open * 0.55, 0, 0, TAU); g.fillStyle = "#e5707a"; g.fill();
  // teeth
  if (F.teeth > 0.05) { g.beginPath(); g.rect(mx - w * 1.2, topY - R * 0.1, w * 2.4, R * 0.1 + open * 0.28 * F.teeth); g.fillStyle = "#fbf6ee"; g.fill(); }
  g.restore();
  g.beginPath();
  g.moveTo(lc[0], lc[1]);
  g.quadraticCurveTo(mx, lerp(topY - R * 0.02, topY - open * 0.35, ro), rc[0], rc[1]);
  g.quadraticCurveTo(lerp(mx + w * 0.9, mx + w * 1.1, ro), lerp(botY, (topY + botY) / 2 + open * 0.1, ro), mx, botY + open * (0.2 + 0.25 * Math.max(0, s)));
  g.quadraticCurveTo(lerp(mx - w * 0.9, mx - w * 1.1, ro), lerp(botY, (topY + botY) / 2 + open * 0.1, ro), lc[0], lc[1]);
  g.closePath(); inkStroke(g, R * 0.032);
  void L;
}

/** SANTA: a big scalloped beard from the cheeks to well below the chin (drawn over the head outline) */
function beard(g: CanvasRenderingContext2D, col: string, R: number, tx: number, F: Face, lx: number, ly: number, amb: string, seed: number) {
  const bx = tx * 0.9, jaw = F.open * R * 0.08;
  const outer: P2[] = [];
  const N = 15;
  for (let i = 0; i <= N; i++) {              // outer scalloped edge: from the left cheek, round the chin, to the right cheek
    const a = Math.PI * (1.02 - 1.04 * (i / N)), r = R * (1.02 + 0.07 * Math.sin(i * 2.3 + seed));
    const x = bx + Math.cos(a) * r * 1.0, y = R * 0.05 + Math.sin(a) * r * 1.45 * (a > 0 && a < Math.PI ? 1 : 0.2) + jaw * Math.sin(a);
    outer.push([x, y]);
  }
  const path = () => {
    g.beginPath(); g.moveTo(bx - R * 0.98, R * 0.02);
    g.quadraticCurveTo(bx - R * 0.62, R * 0.5, bx - R * 0.2, R * 0.38);                 // under the left cheek up to the moustache
    g.quadraticCurveTo(bx, R * 0.34, bx + R * 0.2, R * 0.38);
    g.quadraticCurveTo(bx + R * 0.62, R * 0.5, bx + R * 0.98, R * 0.02);
    for (let i = N; i >= 0; i--) { const [x, y] = outer[i]!, [px, py] = outer[Math.min(N, i + 1)]!; const mx = (x + px) / 2 + (x - bx) * 0.08, my = (y + py) / 2 + (y - R * 0.05) * 0.1; g.quadraticCurveTo(mx, my, x, y); }
    g.closePath();
  };
  const sh = shadeOf(col, amb, 0.8);
  path(); g.fillStyle = col; g.fill();
  g.save(); path(); g.clip();
  const gr = g.createRadialGradient(bx + lx * R * 0.4, R * 0.6 + ly * R * 0.3, R * 0.1, bx, R * 0.9, R * 1.6);
  gr.addColorStop(0, liteOf(col, 1.05)); gr.addColorStop(0.5, col); gr.addColorStop(1, sh); g.fillStyle = gr; g.fillRect(bx - R * 1.4, -R * 0.2, R * 2.8, R * 2.2);
  g.globalAlpha = 0.5;                        // curls
  for (let i = 0; i < 14; i++) { const u = rnd(seed, 900 + i) * 1.6 - 0.8, v = 0.55 + rnd(seed, 950 + i) * 0.85; const x = bx + u * R * (1.05 - 0.4 * v), y = R * (0.1 + v);
    g.beginPath(); g.arc(x, y, R * 0.09, 0.2 * Math.PI, 0.95 * Math.PI); g.strokeStyle = sh; g.lineWidth = R * 0.025; g.stroke(); }
  g.globalAlpha = 1; g.restore();
  path(); inkStroke(g, R * 0.06);
}

function moustache(g: CanvasRenderingContext2D, col: string, R: number, tx: number, F: Face, R0 = 0) {
  if (R0) {                                   // SANTA: a fluffy white moustache sitting on the beard
    const mx = tx * 1.2, my = R0 * 0.38 - F.open * R0 * 0.02;
    for (const sd of [-1, 1]) {
      g.beginPath(); g.moveTo(mx, my - R0 * 0.05);
      g.bezierCurveTo(mx + sd * R0 * 0.16, my - R0 * 0.14, mx + sd * R0 * 0.38, my - R0 * 0.06 - F.smile * R0 * 0.03, mx + sd * R0 * 0.46, my + R0 * 0.08 - F.smile * R0 * 0.05);
      g.bezierCurveTo(mx + sd * R0 * 0.3, my + R0 * 0.12, mx + sd * R0 * 0.12, my + R0 * 0.1, mx, my + R0 * 0.04);
      g.closePath(); g.fillStyle = col; g.fill(); inkStroke(g, R0 * 0.035);
    }
    return;
  }
  const mx = tx * 1.2, my = R * 0.37 - F.open * R * 0.02;
  for (const sd of [-1, 1]) {
    g.beginPath(); g.moveTo(mx, my - R * 0.03);
    g.bezierCurveTo(mx + sd * R * 0.12, my - R * 0.09, mx + sd * R * 0.28, my - R * 0.02 - F.smile * R * 0.03, mx + sd * R * 0.33, my + R * 0.06 - F.smile * R * 0.05);
    g.bezierCurveTo(mx + sd * R * 0.22, my + R * 0.06, mx + sd * R * 0.1, my + R * 0.06, mx, my + R * 0.03);
    g.closePath(); g.fillStyle = col; g.fill(); inkStroke(g, R * 0.03);
  }
}

// ---------------- hair ----------------
function hairBack(g: CanvasRenderingContext2D, L: Look, R: number, P: Pose, tx: number) {
  const st = L.hair.style;
  if (st !== "long" && st !== "bun" && st !== "bob") return;
  g.save(); g.rotate((P.hairLag * Math.PI) / 180);
  const col = L.hair.col;
  g.beginPath();
  if (st === "bun") { g.arc(-tx * 0.4, -R * 1.02, R * 0.36, 0, TAU); }
  else if (st === "bob") { g.ellipse(-tx * 0.2, R * 0.05, R * 1.12, R * 1.0, 0, 0, TAU); }
  else { g.moveTo(-R * 1.05, -R * 0.2); g.quadraticCurveTo(-R * 1.25, R * 1.0, -R * 0.9, R * 1.55); g.lineTo(R * 0.9, R * 1.55); g.quadraticCurveTo(R * 1.25, R * 1.0, R * 1.05, -R * 0.2); g.closePath(); }
  g.fillStyle = mul(col, 0.78); g.fill(); inkStroke(g, R * 0.065);
  g.restore();
}

/** the visible fringe / crown. shadowOnly draws the silhouette in `fill` (used for the soft forehead shadow) */
function hairFront(g: CanvasRenderingContext2D, L: Look, R: number, P: Pose, tx: number, fill: string | null, shadowOnly: boolean) {
  const st = L.hair.style, col = L.hair.col, seed = L.seed;
  if (st === "bald" && !shadowOnly) return;
  if (st === "bald") return;
  g.save(); g.rotate((P.hairLag * Math.PI) / 180);
  const sh = tx * 0.55;                                       // hair parallax (less than the face)
  let pts: P2[] = [];
  const fringeY = -R * 0.47;
  if (st === "bowl" || st === "bob" || st === "long" || st === "bun") {
    // crown arc + a jagged fringe (the reference's zig-zag bangs)
    const n = 7;
    pts.push([-R * 1.04 + sh * 0.3, -R * 0.02]);
    for (let i = 0; i <= 24; i++) { const a = Math.PI + (i / 24) * Math.PI; pts.push([Math.cos(a) * R * 1.05 + sh * 0.4, Math.sin(a) * R * 1.03 - R * 0.02]); }
    pts.push([R * 1.04 + sh * 0.3, -R * 0.02]);
    for (let i = n; i >= 0; i--) {
      const x = lerp(-R * 0.98, R * 0.98, i / n) + sh;
      const dip = (i % 2 ? 0.12 : -0.02) * R + R * 0.05 * (rnd(seed, 500 + i) - 0.5);
      const edgeUp = Math.pow(Math.abs(x - sh) / R, 2) * R * 0.25;
      pts.push([x, fringeY + dip + edgeUp - (st === "bun" ? R * 0.08 : 0)]);
    }
  } else if (st === "swept") {
    pts = [[-R * 1.04, -R * 0.1]];
    for (let i = 0; i <= 24; i++) { const a = Math.PI + (i / 24) * Math.PI; pts.push([Math.cos(a) * R * 1.06 + sh * 0.4, Math.sin(a) * R * 1.05 - R * 0.02]); }
    pts.push([R * 1.04, -R * 0.15], [R * 0.6 + sh, -R * 0.62], [R * 0.1 + sh, -R * 0.55], [-R * 0.5 + sh, -R * 0.42], [-R * 0.95, -R * 0.3]);
  } else if (st === "curly") {
    for (let i = 0; i <= 30; i++) { const a = Math.PI * 0.95 + (i / 30) * Math.PI * 1.1, r = R * (1.12 + 0.07 * Math.sin(i * 2.2 + seed)); pts.push([Math.cos(a) * r + sh * 0.4, Math.sin(a) * r - R * 0.02]); }
    for (let i = 8; i >= 0; i--) { const x = lerp(-R * 0.95, R * 0.95, i / 8) + sh; pts.push([x, -R * 0.45 + (i % 2 ? 0.08 : -0.04) * R]); }
  } else if (st === "spiky") {
    for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI, r = R * (i % 2 ? 1.28 : 1.02); pts.push([Math.cos(a) * r + sh * 0.4, Math.sin(a) * r]); }
    pts.push([R * 0.95, -R * 0.3], [-R * 0.95, -R * 0.3]);
  }
  if (st === "bob" || st === "long") {
    // side locks framing the face down to the jaw (drawn as part of the same silhouette)
    const out: P2[] = [];
    for (let i = 0; i <= 24; i++) { const a = Math.PI + (i / 24) * Math.PI; out.push([Math.cos(a) * R * 1.07 + sh * 0.4, Math.sin(a) * R * 1.05 - R * 0.02]); }
    const jaw = st === "bob" ? R * 0.62 : R * 0.95;
    out.push([R * 1.1 + sh * 0.3, R * 0.2], [R * 1.02 + sh * 0.3, jaw], [R * 0.84 + sh * 0.5, jaw - R * 0.08], [R * 0.82 + sh * 0.6, R * 0.05], [R * 0.72 + sh, fringeY + R * 0.2]);
    for (let i = 6; i >= 0; i--) { const x = lerp(-R * 0.7, R * 0.7, i / 6) + sh; out.push([x, fringeY + (i % 2 ? 0.1 : -0.02) * R + R * 0.04 * (rnd(seed, 520 + i) - 0.5)]); }
    out.push([-R * 0.72 + sh, fringeY + R * 0.2], [-R * 0.82 + sh * 0.6, R * 0.05], [-R * 0.84 + sh * 0.5, jaw - R * 0.08], [-R * 1.02 + sh * 0.3, jaw], [-R * 1.1 + sh * 0.3, R * 0.2]);
    pts = out;
  }
  pathOf(g, pts);
  if (shadowOnly) { g.fillStyle = fill!; g.fill(); g.restore(); return; }
  const hg = g.createLinearGradient(0, -R * 1.05, 0, fringeY + R * 0.12);
  hg.addColorStop(0, liteOf(col, 1.15)); hg.addColorStop(0.5, col); hg.addColorStop(1, mul(col, 0.8));
  g.fillStyle = hg; g.fill();
  // strands + a soft sheen band
  g.save(); pathOf(g, pts); g.clip();
  const sb = g.createLinearGradient(-R, -R * 0.75, R, -R * 0.6); sb.addColorStop(0.25, "rgba(255,255,255,0)"); sb.addColorStop(0.4, "rgba(255,250,235,0.22)"); sb.addColorStop(0.55, "rgba(255,255,255,0)");
  g.fillStyle = sb; g.fillRect(-R * 1.3, -R * 1.3, R * 2.6, R * 1.3);
  g.globalAlpha = 0.45;
  for (let i = 0; i < 9; i++) {
    const x = lerp(-R * 0.8, R * 0.8, i / 8) + sh, k = rnd(seed, 600 + i);
    taper(g, quad([x * 0.4, -R * 0.98], [x * 0.85 + R * 0.05 * (k - 0.5), -R * 0.7], [x, fringeY + R * 0.02]), 1, R * 0.022, mul(col, 0.55));
  }
  g.globalAlpha = 1; g.restore();
  pathOf(g, pts); inkStroke(g, R * 0.065);
  g.restore();
}

/** POCARI: a surgical mask pulled down under the chin: a pleated band hugging the jaw, ear loops up the head sides */
function chinMask(g: CanvasRenderingContext2D, col: string, R: number, tx: number, amb: string) {
  const cS = shadeOf(col, amb, 0.78), x0 = tx * 0.6;
  g.beginPath(); g.moveTo(x0 - R * 0.74, R * 0.6); g.quadraticCurveTo(x0, R * 0.74, x0 + R * 0.74, R * 0.6); g.lineTo(x0 + R * 0.62, R * 0.96); g.quadraticCurveTo(x0, R * 1.12, x0 - R * 0.62, R * 0.96); g.closePath();
  const gr = g.createLinearGradient(0, R * 0.6, 0, R * 1.1); gr.addColorStop(0, liteOf(col, 1.08)); gr.addColorStop(1, cS); g.fillStyle = gr; g.fill(); inkStroke(g, R * 0.05);
  for (const k of [0.33, 0.6]) { g.beginPath(); g.moveTo(x0 - R * 0.68, R * (0.62 + k * 0.34)); g.quadraticCurveTo(x0, R * (0.78 + k * 0.32), x0 + R * 0.68, R * (0.62 + k * 0.34)); g.strokeStyle = rgba(cS, 0.9); g.lineWidth = R * 0.025; g.stroke(); }
  for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(x0 + sd * R * 0.72, R * 0.64); g.quadraticCurveTo(x0 + sd * R * 1.02, R * 0.3, x0 + sd * R * 0.96, R * 0.02); g.strokeStyle = "#f4f4f0"; g.lineWidth = R * 0.03; g.stroke(); }
}
/** POCARI: round wire glasses over the eyes (they follow the feature slide) */
function glasses(g: CanvasRenderingContext2D, col: string, R: number, tx: number, F: Face, P: Pose) {
  const ey = R * 0.05 - F.lidB * R * 0.01, rr = R * 0.25;
  for (const sd of [-1, 1]) {
    const far = P.turn * sd < 0 ? Math.abs(P.turn) : 0, ex = sd * R * 0.36 * (1 - 0.18 * far) + tx;
    g.beginPath(); g.ellipse(ex, ey, rr * (1 - 0.25 * far), rr * 0.92, 0, 0, TAU); g.fillStyle = "rgba(220,240,255,0.16)"; g.fill();
    g.strokeStyle = INK; g.lineWidth = R * 0.075; g.stroke(); g.strokeStyle = col; g.lineWidth = R * 0.035; g.stroke();
    g.beginPath(); g.ellipse(ex - rr * 0.35, ey - rr * 0.4, rr * 0.22, rr * 0.1, -0.5, 0, TAU); g.fillStyle = "rgba(255,255,255,0.55)"; g.fill();
  }
  const xl = -R * 0.36 + tx + rr * 0.95, xr = R * 0.36 + tx - rr * 0.95;
  g.beginPath(); g.moveTo(xl, ey - rr * 0.2); g.quadraticCurveTo((xl + xr) / 2, ey - rr * 0.42, xr, ey - rr * 0.2); g.strokeStyle = INK; g.lineWidth = R * 0.06; g.stroke(); g.strokeStyle = col; g.lineWidth = R * 0.03; g.stroke();
}

function hat(g: CanvasRenderingContext2D, L: Look, R: number, P: Pose, tx: number, lx: number, ly: number, amb: string) {
  const col = L.hatCol ?? "#7a3a2a", cS = shadeOf(col, amb, 0.75);
  g.save(); g.rotate((P.hairLag * 0.6 * Math.PI) / 180);
  const sh = tx * 0.5;
  const shadedFill = (x0: number, x1: number) => { const hg = g.createLinearGradient(x0, 0, x1, 0); hg.addColorStop(0, liteOf(col, 1.12)); hg.addColorStop(0.5, col); hg.addColorStop(1, cS); return hg; };
  if (L.hat === "cap") {
    g.beginPath(); g.ellipse(sh, -R * 0.62, R * 1.02, R * 0.62, 0, Math.PI, TAU); g.closePath(); g.fillStyle = shadedFill(lx * R, -lx * R); g.fill(); inkStroke(g, R * 0.065);
    g.beginPath(); g.ellipse(sh + R * 0.25, -R * 0.6, R * 0.85, R * 0.14, 0.05, 0, TAU); g.fillStyle = cS; g.fill(); inkStroke(g, R * 0.05);
    g.beginPath(); g.arc(sh, -R * 1.22, R * 0.08, 0, TAU); g.fillStyle = mul(col, 0.8); g.fill(); inkStroke(g, R * 0.03);
  } else if (L.hat === "helmet") {
    // 1970s riot-police helmet: a hard dome down to the brow, a white band, a raised clear visor on the brim, neck flap
    g.beginPath(); g.moveTo(-R * 1.1, -R * 0.12); g.bezierCurveTo(-R * 1.15, -R * 1.45, R * 1.15, -R * 1.45, R * 1.1, -R * 0.12);
    g.lineTo(R * 1.12, R * 0.18); g.lineTo(R * 0.92, R * 0.2); g.lineTo(R * 0.92, -R * 0.2); g.quadraticCurveTo(sh, -R * 0.42, -R * 0.92, -R * 0.2); g.lineTo(-R * 0.92, R * 0.2); g.lineTo(-R * 1.12, R * 0.18); g.closePath();
    g.fillStyle = shadedFill(lx * R, -lx * R); g.fill(); inkStroke(g, R * 0.065);
    g.beginPath(); g.moveTo(-R * 1.0, -R * 0.62); g.quadraticCurveTo(sh, -R * 0.82, R * 1.0, -R * 0.62); g.strokeStyle = "#f2f0ea"; g.lineWidth = R * 0.1; g.stroke();
    g.beginPath(); g.moveTo(-R * 0.98, -R * 0.36); g.quadraticCurveTo(sh, -R * 0.62, R * 0.98, -R * 0.36); g.lineTo(R * 0.9, -R * 0.52); g.quadraticCurveTo(sh, -R * 0.78, -R * 0.9, -R * 0.52); g.closePath();
    g.fillStyle = "rgba(190,220,240,0.55)"; g.fill(); inkStroke(g, R * 0.04);
    g.beginPath(); g.ellipse(sh - R * 0.35 + lx * R * 0.2, -R * 0.98, R * 0.22, R * 0.09, -0.4, 0, TAU); g.fillStyle = "rgba(255,255,255,0.35)"; g.fill();
  } else if (L.hat === "police") {
    // a peaked police cap: flat crown, dark band, a shiny peak, a small gold badge
    g.beginPath(); g.moveTo(-R * 0.95, -R * 0.55); g.lineTo(-R * 1.08, -R * 1.02); g.quadraticCurveTo(sh, -R * 1.22, R * 1.08, -R * 1.02); g.lineTo(R * 0.95, -R * 0.55); g.closePath();
    g.fillStyle = shadedFill(lx * R, -lx * R); g.fill(); inkStroke(g, R * 0.065);
    g.beginPath(); g.rect(-R * 0.95, -R * 0.72, R * 1.9, R * 0.18); g.fillStyle = "#1a1a24"; g.fill(); inkStroke(g, R * 0.04);
    g.beginPath(); g.ellipse(sh, -R * 0.52, R * 0.85, R * 0.16, 0, 0, Math.PI); g.fillStyle = "#14141a"; g.fill(); inkStroke(g, R * 0.05);
    g.beginPath(); g.arc(sh, -R * 0.84, R * 0.1, 0, TAU); g.fillStyle = "#e8c050"; g.fill(); inkStroke(g, R * 0.03);
  } else if (L.hat === "beret") {
    g.beginPath(); g.ellipse(sh - R * 0.1, -R * 0.82, R * 1.08, R * 0.38, -0.12, 0, TAU); g.fillStyle = shadedFill(lx * R, -lx * R); g.fill(); inkStroke(g, R * 0.065);
    g.beginPath(); g.moveTo(sh - R * 0.05, -R * 1.18); g.lineTo(sh + R * 0.02, -R * 1.3); inkStroke(g, R * 0.05);
  } else if (L.hat === "goggles") {
    // brass goggles pushed up on the forehead, strap round the head
    g.beginPath(); g.moveTo(-R * 1.02, -R * 0.52); g.quadraticCurveTo(sh, -R * 0.62, R * 1.02, -R * 0.52); inkStroke(g, R * 0.12); g.strokeStyle = "#5a3a26"; g.lineWidth = R * 0.07; g.stroke();
    for (const sd of [-1, 1]) {
      const x = sh + sd * R * 0.3, y = -R * 0.6;
      g.beginPath(); g.arc(x, y, R * 0.21, 0, TAU); g.fillStyle = "#c9953a"; g.fill(); inkStroke(g, R * 0.05);
      const lg = g.createRadialGradient(x + lx * R * 0.06, y + ly * R * 0.06, 1, x, y, R * 0.15); lg.addColorStop(0, "#d8f6ff"); lg.addColorStop(0.5, "#6ab8d0"); lg.addColorStop(1, "#2a5a78");
      g.beginPath(); g.arc(x, y, R * 0.14, 0, TAU); g.fillStyle = lg; g.fill(); inkStroke(g, R * 0.03);
      g.beginPath(); g.ellipse(x + lx * R * 0.06, y + ly * R * 0.06, R * 0.05, R * 0.03, -0.6, 0, TAU); g.fillStyle = "rgba(255,255,255,0.85)"; g.fill();
    }
    g.beginPath(); g.moveTo(sh - R * 0.09, -R * 0.62); g.lineTo(sh + R * 0.09, -R * 0.62); inkStroke(g, R * 0.05);
  } else if (L.hat === "kerchief") {
    g.beginPath(); g.moveTo(-R * 1.05, -R * 0.3); g.quadraticCurveTo(sh, -R * 1.45, R * 1.05, -R * 0.3); g.quadraticCurveTo(sh, -R * 0.55, -R * 1.05, -R * 0.3); g.closePath();
    g.fillStyle = shadedFill(lx * R, -lx * R); g.fill(); inkStroke(g, R * 0.065);
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(sh + (i - 2.5) * R * 0.3, -R * (0.7 + 0.15 * Math.sin(i)), R * 0.04, 0, TAU); g.fillStyle = "rgba(255,255,255,0.8)"; g.fill(); }
  } else if (L.hat === "cowboy") {
    // a Texan cowboy hat: tall creased crown with a band, a wide brim curled up at both sides
    g.beginPath(); g.moveTo(-R * 0.78, -R * 0.66); g.bezierCurveTo(-R * 0.86, -R * 1.25, -R * 0.62, -R * 1.62, -R * 0.28, -R * 1.5);
    g.quadraticCurveTo(sh, -R * 1.32, R * 0.28, -R * 1.5); g.bezierCurveTo(R * 0.62, -R * 1.62, R * 0.86, -R * 1.25, R * 0.78, -R * 0.66); g.closePath();
    g.fillStyle = shadedFill(lx * R, -lx * R); g.fill(); inkStroke(g, R * 0.065);
    g.beginPath(); g.moveTo(sh, -R * 1.36); g.quadraticCurveTo(sh + R * 0.04, -R * 1.1, sh, -R * 0.95); g.strokeStyle = cS; g.lineWidth = R * 0.05; g.stroke();
    g.beginPath(); g.moveTo(-R * 0.8, -R * 0.8); g.quadraticCurveTo(sh, -R * 0.9, R * 0.8, -R * 0.8); g.lineTo(R * 0.79, -R * 0.68); g.quadraticCurveTo(sh, -R * 0.78, -R * 0.79, -R * 0.68); g.closePath(); g.fillStyle = "#3a2418"; g.fill(); inkStroke(g, R * 0.03);
    g.beginPath(); g.moveTo(-R * 1.62, -R * 0.98); g.quadraticCurveTo(-R * 1.4, -R * 0.62, -R * 0.9, -R * 0.6); g.quadraticCurveTo(sh, -R * 0.5, R * 0.9, -R * 0.6);
    g.quadraticCurveTo(R * 1.4, -R * 0.62, R * 1.62, -R * 0.98); g.quadraticCurveTo(R * 1.45, -R * 0.42, R * 0.9, -R * 0.36); g.quadraticCurveTo(sh, -R * 0.26, -R * 0.9, -R * 0.36); g.quadraticCurveTo(-R * 1.45, -R * 0.42, -R * 1.62, -R * 0.98); g.closePath();
    g.fillStyle = shadedFill(lx * R * 1.5, -lx * R * 1.5); g.fill(); inkStroke(g, R * 0.06);
  } else if (L.hat === "santa") {
    // SANTA: a soft red cap flopping to one side, a white fur band and a pompom
    g.beginPath(); g.moveTo(-R * 0.98, -R * 0.62); g.bezierCurveTo(-R * 0.9, -R * 1.55, R * 0.4, -R * 1.75, R * 1.05, -R * 1.2);
    g.quadraticCurveTo(R * 1.3, -R * 0.9, R * 1.22, -R * 0.55); g.quadraticCurveTo(R * 1.0, -R * 1.05, R * 0.6, -R * 1.0); g.quadraticCurveTo(R * 0.9, -R * 0.8, R * 0.98, -R * 0.62); g.closePath();
    g.fillStyle = shadedFill(lx * R, -lx * R); g.fill(); inkStroke(g, R * 0.065);
    g.beginPath(); g.moveTo(-R * 0.2, -R * 1.45); g.quadraticCurveTo(R * 0.3, -R * 1.2, R * 0.55, -R * 1.02); g.strokeStyle = cS; g.lineWidth = R * 0.05; g.stroke();
    const fur = "#f8f6f2", furS = shadeOf(fur, amb, 0.8);
    g.beginPath(); g.ellipse(sh, -R * 0.62, R * 1.08, R * 0.22, 0, 0, TAU); const fg = g.createLinearGradient(0, -R * 0.84, 0, -R * 0.4); fg.addColorStop(0, fur); fg.addColorStop(1, furS); g.fillStyle = fg; g.fill(); inkStroke(g, R * 0.06);
    g.beginPath(); g.arc(R * 1.22, -R * 0.5, R * 0.2, 0, TAU); g.fillStyle = fur; g.fill(); inkStroke(g, R * 0.05);
  } else if (L.hat === "scrub") {
    // POCARI: a surgical scrub cap: a soft dome down to the brow, a band
    g.beginPath(); g.moveTo(-R * 1.02, -R * 0.34); g.bezierCurveTo(-R * 1.12, -R * 1.42, R * 1.12, -R * 1.42, R * 1.02, -R * 0.34); g.quadraticCurveTo(sh, -R * 0.52, -R * 1.02, -R * 0.34); g.closePath();
    g.fillStyle = shadedFill(lx * R, -lx * R); g.fill(); inkStroke(g, R * 0.065);
    g.beginPath(); g.moveTo(-R * 1.0, -R * 0.42); g.quadraticCurveTo(sh, -R * 0.62, R * 1.0, -R * 0.42); g.strokeStyle = cS; g.lineWidth = R * 0.08; g.stroke();
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(sh + (i - 1) * R * 0.42, -R * 0.62); g.quadraticCurveTo(sh + (i - 1) * R * 0.5, -R * 0.95, sh + (i - 1) * R * 0.3, -R * 1.18); g.strokeStyle = rgba(cS, 0.7); g.lineWidth = R * 0.025; g.stroke(); }
  } else if (L.hat === "headband") {
    // POCARI: a 1980 jogger's terry sweatband across the forehead
    g.beginPath(); g.moveTo(-R * 1.0, -R * 0.5); g.quadraticCurveTo(sh, -R * 0.74, R * 1.0, -R * 0.5); g.lineTo(R * 0.98, -R * 0.3); g.quadraticCurveTo(sh, -R * 0.52, -R * 0.98, -R * 0.3); g.closePath();
    g.fillStyle = shadedFill(lx * R, -lx * R); g.fill(); inkStroke(g, R * 0.05);
    g.beginPath(); g.moveTo(-R * 0.98, -R * 0.42); g.quadraticCurveTo(sh, -R * 0.64, R * 0.98, -R * 0.42); g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = R * 0.035; g.stroke();
  } else if (L.hat === "chef") {
    g.beginPath(); g.rect(sh - R * 0.7, -R * 0.95, R * 1.4, R * 0.35); g.fillStyle = "#f4f0ea"; g.fill(); inkStroke(g, R * 0.06);
    g.beginPath(); for (let i = 0; i < 3; i++) g.arc(sh + (i - 1) * R * 0.45, -R * 1.25, R * 0.42, 0, TAU); g.fillStyle = shadedFill(lx * R, -lx * R); g.fill(); inkStroke(g, R * 0.06);
  }
  g.restore();
  void ly;
}
