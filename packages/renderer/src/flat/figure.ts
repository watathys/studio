// A person as flat shapes, built from a small spec (clothes, hair, hat) and the shared rig. Mid-century prints them as
// cels, impasto paints them in oil. Units: feet at (0, 0), 560 tall, y down.
import { HIP_Y, type Gesture } from "./act";
import { ellipse, limb, lerp, xform, type Pt } from "./geom";
import type { FlatProp } from "./props";
import type { ArmPose, FaceSpec } from "./rig";
import { bar, blob, box, oval, poly, round, type Color, type Shape } from "./shapes";
import { wearAt, type Wear, type WearAt } from "./wear";

export type HairStyle = "short" | "side" | "bob" | "bun" | "long" | "curly" | "bald" | "pony" | "quiff" | "topknot" | "pinned";
export type Hat = "cap" | "hardhat" | "beanie" | "chef" | "flatcap" | "fedora" | "kasa" | "headband";
export type Outfit = "tee" | "shirt" | "suit" | "dress" | "coat" | "vest" | "kimono";

export interface FigureSpec {
  skin: Color; hair: Color; hairStyle: HairStyle; hat?: Hat; hatColor?: Color;
  outfit: Outfit; top: Color; /** collar, lapels, sleeves under a vest, the sash of a kimono */ under?: Color; legs: Color; shoes?: Color;
  apron?: Color; tie?: Color; scarf?: Color; glasses?: boolean; moustache?: boolean; beard?: boolean;
  /** 1 = average */
  width?: number; headW?: number; headH?: number;
  /** anime: the colour of the eyes, and long lashes */
  eyes?: Color;
  lashes?: boolean;
  /** drawn on them for one video */
  worn?: Wear;
}

export interface CastDef { id: string; description: string; /** 1 = adult */ height: number; spec: FigureSpec }

export interface FigureLook {
  ink: Color;
  blush: Color;
  nose: Color;
  mouth: Color;
  /** head size, 1 = cartoon */
  head: number;
  /** a dark edge round fingers (cel styles); without it hands are plain paint */
  outlineHands: boolean;
  /** draws the head its own way */
  drawHead?: (spec: FigureSpec, look: FigureLook, st: FigureState) => Head;
}
export interface Head { /** hair that hangs down behind the body */ behind?: Shape[]; shapes: Shape[]; eyes: Pt[]; /** the features again */ face: Shape[]; /** where things on the head go */ at: WearAt }

export interface FigureState { g: Gesture; /** the thing in the hand */ holds?: FlatProp; facing: -1 | 0 | 1; /** where the head is turned, if not the way the body faces */ look?: -1 | 0 | 1; /** a clock in seconds, for people who move to a beat */ t?: number }
export interface FigureParts { behind: Shape[]; body: Shape[]; head: Shape[]; front: Shape[]; /** the features and glasses again, for styles that lay them over the paint */ face: Shape[]; neck: Pt; eyes: Pt[]; mainShoulder: Pt }

export const SHOULDER_Y = -392;
export const NECK_Y = -412;

export const mirror = (shapes: Shape[], s: number): Shape[] => (s === 1 ? shapes : shapes.map((q) => ({ ...q, p: q.p.map(([x, y]) => [-x, y] as const) })));

function hand(at: Pt, a: number, kind: ArmPose["kind"], skin: Color, ink: Color | null): Shape[] {
  const finger = (r: number, from: number, to: number, w: number): [Pt[], number] => [[[Math.cos(r) * from, Math.sin(r) * from], [Math.cos(r) * to, Math.sin(r) * to]], w];
  const parts: [Pt[], number][] = kind === "open" ? [finger(-0.5, 8, 33, 10), finger(0, 8, 37, 10), finger(0.5, 8, 33, 10), finger(-1.45, 4, 24, 10)]
    : kind === "point" ? [finger(-0.08, 8, 44, 11), finger(0.7, 6, 18, 13), finger(-1.3, 4, 20, 10)]
    : kind === "flat" ? [finger(-0.16, 8, 34, 13), finger(0.16, 8, 34, 13), finger(-1.1, 4, 22, 10)]
    : kind === "fist" ? [finger(0, 4, 13, 26)] : [finger(0.12, 4, 22, 17), finger(-0.9, 2, 16, 9)];
  const place = (p: readonly Pt[]) => xform(p, at[0], at[1], a);
  const grown = (extra: number): Shape[] => [...parts.map(([line, w]) => ({ p: place(limb(line, w + extra)), c: skin, line: 0 }) as Shape), { p: place(ellipse(9, 0, 15 + extra / 2, 13.5 + extra / 2, 18)), c: skin, line: 0 }];
  return ink ? [...grown(7).map((s) => ({ ...s, c: ink })), ...grown(0)] : grown(2);
}

function armShapes(spec: FigureSpec, look: FigureLook, p: ArmPose, side: 1 | -1, lift: number, shoulderX: number): Shape[] {
  const sh: Pt = [shoulderX, SHOULDER_Y + 14 - lift];
  const el: Pt = [sh[0] + p.el[0], sh[1] + p.el[1]];
  const ha = p.hand;
  const a = Math.atan2(ha[1] - el[1], ha[0] - el[0]);
  const sleeve = spec.outfit === "vest" ? spec.under ?? "#f3ead8" : spec.top;
  const short = spec.outfit === "tee" || spec.outfit === "dress";
  const half: Pt = [lerp(sh[0], el[0], 0.72), lerp(sh[1], el[1], 0.72)];
  const wrist: Pt = [lerp(el[0], ha[0], 0.9), lerp(el[1], ha[1], 0.9)];
  const droop = Math.min(96, 60 + Math.abs(ha[0] - sh[0]) * 0.22); // a kimono sleeve hangs from the whole arm
  const shapes: Shape[] = spec.outfit === "kimono"
    ? [{ p: limb([el, ha], 22, 18), c: spec.skin, line: 0.8 }, poly([[sh[0] - 14, sh[1] - 16], [sh[0] + 12, sh[1] - 14], [el[0] + 10, el[1] - 18], [wrist[0] - 4, wrist[1] - 18], [wrist[0] - 8, wrist[1] + droop], [lerp(el[0], wrist[0], 0.35), lerp(el[1], wrist[1], 0.35) + droop], [sh[0] - 16, sh[1] + 44]], sleeve)]
    : short
    ? [{ p: limb([sh, el, ha], 25, 19), c: spec.skin, line: 0.8 }, { p: limb([sh, half], 38, 36), c: sleeve }]
    : [{ p: limb([sh, el, wrist], spec.outfit === "coat" ? 42 : 36, spec.outfit === "coat" ? 32 : 27), c: sleeve }];
  return mirror([...shapes, ...hand(ha, a, p.kind, spec.skin, look.outlineHands ? look.ink : null)], side);
}

export function held(def: FlatProp, p: ArmPose, side: 1 | -1): Shape[] {
  if (def.kind !== "held") return [];
  const ha = p.hand;
  return def.draw().map((s) => ({ ...s, p: s.p.map(([x, y]) => [x + (ha[0] + 10) * side, y + ha[1] - 4] as const) }));
}

/** One leg from a fixed hip to a foot that may have moved; the knee goes forwards when the two come closer. */
function legShapes(k: 1 | -1, half: number, foot: Pt, crouch: number, fwd: number, color: Color, shoes: Color, bare: boolean): Shape[] {
  const [fx, fy] = [foot[0] * fwd, foot[1]];
  const hipY = (bare ? -150 : -300) + crouch;
  const [top, sole] = [bare ? 18 : half * 0.5, bare ? 18 : half * 0.275 + 12];
  const ankle: Pt = [k * sole + fx, -18 + fy];
  const short = Math.max(0, 282 - Math.hypot(k * top - ankle[0], (bare ? -300 + crouch : hipY) - ankle[1]));
  const walks = foot[0] !== 0; // seen from the side: knees and toes point the way they go
  const bend = walks ? Math.min(52, Math.sqrt(short * 170)) * fwd : Math.min(20, short * 0.8) * k;
  const knee: Pt = [(k * top + ankle[0]) / 2 + bend, (hipY + ankle[1]) / 2 + 6];
  const shoe = blob([[6, -20], [30, -24], [58, -8], [56, 2], [6, 2]].map(([x, y]) => [(walks ? k * sole + fwd * (x! - 22) : k * x!) + fx, y! + fy] as const), shoes);
  if (bare) return [bar([[k * top, hipY - 20], knee, ankle], 20, color), shoe];
  const [in0, out0] = [k * 4, k * half];
  const w = half * 0.36 + 8;
  return [poly([[in0, hipY], [out0, hipY], [knee[0] + k * w, knee[1]], [ankle[0] + k * (half * 0.275 + 3), ankle[1]], [ankle[0] - k * (half * 0.275 + 3), ankle[1]], [knee[0] - k * w, knee[1]]], color, { dir: 90 }), shoe];
}

function torso(spec: FigureSpec, g: Gesture, side: 1 | -1): { legs: Shape[]; upper: Shape[] } {
  const w = spec.width ?? 1;
  const [s, m, h] = [58 * w, 50 * w + (w - 1) * 46, 52 * w + (w - 1) * 40];
  const shoes = spec.shoes ?? "dark";
  const under = spec.under ?? "#f3ead8";
  const bare = spec.outfit === "dress";
  const legs = ([-1, 1] as const).flatMap((k) => legShapes(k, spec.outfit === "kimono" ? h * 0.7 : h, g.feet[k === side ? 0 : 1], g.crouch, side, bare ? spec.skin : spec.legs, shoes, bare));
  const chest = blob([[-s + 28, -410], [s - 28, -410], [s - 2, -384], [m, -330], [h, -284], [-h, -284], [-m, -330], [-s + 2, -384]], spec.top, { dir: 90 });
  const vNeck = poly([[-20, -408], [20, -408], [0, -340]], under, { line: 0.6 });
  const tie = spec.tie ? [poly([[-8, -400], [8, -400], [11, -332], [0, -316], [-11, -332]], spec.tie, { line: 0.6 })] : [];
  const upper = ((): Shape[] => { switch (spec.outfit) {
    case "dress": {
      return [poly([[-40 * w, -310], [40 * w, -310], [88 * w, -128], [-88 * w, -128]], spec.top, { dir: 90 }), chest, box(-44 * w, -312, 88 * w, 16, under, { line: 0.5 })];
    }
    case "coat":
      return [chest, poly([[-h, -300], [h, -300], [h * 1.35, -118], [-h * 1.35, -118]], spec.top, { dir: 90 }), vNeck, ...tie, poly([[-4, -340], [4, -340], [5, -120], [-5, -120]], "dark", { line: 0 }), oval(16, -300, 5, 5, "dark", { line: 0 }), oval(16, -250, 5, 5, "dark", { line: 0 })];
    case "kimono": {
      const robe = poly([[-h, -300], [h, -300], [h * 1.22, -60], [-h * 1.22, -60]], spec.top, { dir: 90 });
      return [robe, chest, poly([[-26, -412], [-8, -412], [26, -312], [8, -312]], under, { line: 0.5 }), poly([[26, -412], [8, -412], [-24, -312], [-8, -312]], under, { line: 0.5 }),
        poly([[-6, -268], [8, -268], [20, -60], [12, -60]], "dark", { line: 0 }), box(-h - 4, -322, h * 2 + 8, 48, spec.tie ?? "accent", { line: 0.8 }), box(-h - 4, -302, h * 2 + 8, 8, under, { line: 0 })];
    }
    case "suit":
      return [chest, vNeck, ...tie, poly([[-22, -410], [-4, -322], [-34, -352]], spec.top, { line: 0.8 }), poly([[22, -410], [4, -322], [34, -352]], spec.top, { line: 0.8 }), oval(4, -304, 4, 4, "gold", { line: 0 })];
    case "vest":
      return [{ ...chest, c: under }, blob([[-s + 20, -404], [-22, -406], [0, -344], [22, -406], [s - 20, -404], [m - 4, -330], [h, -282], [-h, -282], [-m + 4, -330]], spec.top, { dir: 90 }), ...tie];
    case "shirt":
      return [chest, poly([[-20, -410], [0, -384], [-26, -380]], under, { line: 0.6 }), poly([[20, -410], [0, -384], [26, -380]], under, { line: 0.6 }), ...tie, ...[0, 1, 2].map((i) => oval(0, -364 + i * 28, 3.5, 3.5, under, { line: 0 }))];
    default:
      return [chest, blob([[-22, -410], [22, -410], [0, -394]], under, { line: 0 })];
  } })();
  return { legs, upper };
}

const apron = (c: Color, w: number): Shape[] => [bar([[-26, -404], [-30, -352]], 8, c), bar([[26, -404], [30, -352]], 8, c), poly([[-34 * w, -356], [34 * w, -356], [52 * w, -300], [56 * w, -170], [-56 * w, -170], [-52 * w, -300]], c, { dir: 90 }), round(-24, -262, 48, 40, 5, c, { line: 0.7 })];

/** Hair behind the head, then over it. `H` is the head: half width, half height, centre y. */
function hair(spec: FigureSpec, rx: number, ry: number, cy: number): { back: Shape[]; top: Shape[] } {
  const c = spec.hair;
  const top = cy - ry;
  const cap = (drop: number, extra = 7): Shape => blob([[-rx - extra, cy + drop], [-rx - extra + 2, cy - ry * 0.55], [-rx * 0.5, top - 12], [rx * 0.5, top - 12], [rx + extra - 2, cy - ry * 0.55], [rx + extra, cy + drop], [rx * 0.82, cy - ry * 0.42], [rx * 0.2, cy - ry * 0.56], [-rx * 0.5, cy - ry * 0.46], [-rx * 0.86, cy - ry * 0.3]], c, { line: 0.5 });
  switch (spec.hairStyle) {
    case "bald": return { back: [oval(-rx, cy + 4, 13, 22, c, { line: 0.4 }), oval(rx, cy + 4, 13, 22, c, { line: 0.4 })], top: [] };
    case "bob": return { back: [blob([[-rx - 18, cy + ry * 0.72], [-rx - 16, cy - ry * 0.4], [0, top - 16], [rx + 16, cy - ry * 0.4], [rx + 18, cy + ry * 0.72], [rx * 0.6, cy + ry * 0.5], [-rx * 0.6, cy + ry * 0.5]], c)], top: [cap(6, 10)] };
    case "long": return { back: [blob([[-rx - 16, cy + ry * 1.5], [-rx - 14, cy - ry * 0.3], [0, top - 14], [rx + 14, cy - ry * 0.3], [rx + 16, cy + ry * 1.5], [rx * 0.72, cy + ry * 1.56], [rx * 0.6, cy + ry * 0.6], [-rx * 0.6, cy + ry * 0.6], [-rx * 0.72, cy + ry * 1.56]], c)], top: [cap(-6, 7), blob([[-rx * 1.02, cy - ry * 0.1], [-rx * 0.8, top - 6], [rx * 0.1, top - 15], [rx * 0.5, cy - ry * 0.62], [-rx * 0.3, cy - ry * 0.4]], c, { line: 0.4 })] };
    case "bun": return { back: [oval(0, top - 24, 30, 27, c)], top: [cap(-6, 6)] };
    case "pony": return { back: [blob([[-rx * 0.3, top + 4], [-rx - 46, top + 14], [-rx - 58, cy + ry * 0.9], [-rx - 24, cy + ry * 0.4], [-rx * 0.6, cy - ry * 0.4]], c)], top: [cap(-4, 6)] };
    case "curly": return { back: [], top: Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 + i / 8); return oval(Math.cos(a) * (rx + 6), cy - ry * 0.34 + Math.sin(a) * ry * 0.86, 23, 22, c, { line: 0.5 }); }).concat([oval(0, top + 12, rx * 0.72, 26, c, { line: 0 })]) };
    case "quiff": return { back: [], top: [cap(-2, 5), blob([[-rx * 0.9, top + 14], [-rx * 0.3, top - 34], [rx * 0.8, top - 36], [rx * 1.05, top - 2], [rx * 0.2, top + 16]], c, { line: 0.5 })] };
    case "topknot": return { back: [oval(0, top - 14, 13, 20, c)], top: [blob([[-rx - 4, cy - ry * 0.02], [-rx - 1, cy - ry * 0.6], [-rx * 0.5, top - 8], [rx * 0.5, top - 8], [rx + 1, cy - ry * 0.6], [rx + 4, cy - ry * 0.02], [rx * 0.8, cy - ry * 0.5], [0, cy - ry * 0.7], [-rx * 0.8, cy - ry * 0.5]], c, { line: 0.5 }), box(-12, top - 10, 24, 8, "accent", { line: 0 })] };
    case "pinned": return { back: [oval(0, top - 18, rx * 0.62, 34, c), oval(-rx - 6, cy - ry * 0.12, 24, 38, c), oval(rx + 6, cy - ry * 0.12, 24, 38, c)], top: [cap(-6, 10), bar([[-rx * 0.75, top - 38], [rx * 0.75, top - 8]], 6, "gold"), oval(rx * 0.8, top - 6, 10, 10, "accent", { line: 0 })] };
    case "side": return { back: [], top: [cap(2, 5), blob([[-rx * 0.96, cy - ry * 0.3], [-rx * 0.7, top - 10], [rx * 0.3, top - 16], [rx, cy - ry * 0.62], [rx * 0.1, cy - ry * 0.48]], c, { line: 0 })] };
    default: return { back: [], top: [cap(0, 5)] };
  }
}

export function hat(spec: FigureSpec, rx: number, top: number, turn: number): Shape[] {
  const c = spec.hatColor ?? "accent";
  const dome = (h: number, y: number): Shape => blob([[-rx - 8, y], [-rx - 2, y - h * 0.62], [0, y - h], [rx + 2, y - h * 0.62], [rx + 8, y]], c);
  const t = turn || 1;
  switch (spec.hat) {
    case "cap": return [dome(58, top + 34), blob([[t * -10, top + 26], [t * (rx + 14), top + 24], [t * (rx + 52), top + 38], [t * (rx + 6), top + 44], [t * -10, top + 42]], c)];
    case "hardhat": return [dome(64, top + 32), round(-rx - 22, top + 26, rx * 2 + 44, 15, 7, c), box(-9, top - 30, 18, 56, c, { line: 0.7 })];
    case "beanie": return [dome(62, top + 30), round(-rx - 11, top + 18, rx * 2 + 22, 24, 10, c), oval(0, top - 36, 13, 13, c)];
    case "chef": return [blob([[-rx - 16, top - 22], [-rx, top - 72], [0, top - 88], [rx, top - 72], [rx + 16, top - 22], [rx * 0.8, top + 4], [-rx * 0.8, top + 4]], "white"), box(-rx - 2, top - 8, rx * 2 + 4, 34, "white")];
    case "flatcap": return [blob([[-rx - 12, top + 26], [-rx, top - 8], [0, top - 20], [rx + 6, top - 4], [rx + 20, top + 24], [0, top + 34]], c)];
    case "kasa": return [poly([[-rx - 62, top + 34], [0, top - 46], [rx + 62, top + 34]], c), poly([[-rx - 62, top + 34], [rx + 62, top + 34], [rx + 44, top + 46], [-rx - 44, top + 46]], "woodD", { line: 0.5 })];
    case "headband": return [box(-rx - 5, top + 24, rx * 2 + 10, 17, c, { line: 0.6 }), blob([[-t * rx, top + 30], [-t * (rx + 34), top + 14], [-t * (rx + 40), top + 30], [-t * (rx + 6), top + 40]], c, { line: 0.6 })];
    case "fedora": return [dome(66, top + 22), box(-rx - 4, top + 4, rx * 2 + 8, 16, "dark", { line: 0 }), oval(0, top + 24, rx + 40, 13, c)];
    default: return [];
  }
}

export function features(f: FaceSpec, look: FigureLook, cx: number, cy: number, rx: number, ry: number, turn: number, blink: boolean): { shapes: Shape[]; eyes: Pt[] } {
  const { ink } = look;
  const gap = rx * 0.4;
  const ey = cy + ry * 0.02;
  const [lx, ly] = f.look ?? [0, 0];
  const eyes: Pt[] = [-1, 1].map((s) => [cx + s * gap * (s === turn ? 0.82 : 1) + lx * (turn || 1), ey + ly] as const);
  const eye = ([x, y]: Pt): Shape[] => {
    if (blink) return [bar([[x - 9, y], [x + 9, y]], 4.5, ink)];
    switch (f.eyes) {
      case "wide": return [oval(x, y, 12, 14, "white", { line: 0.7 }), oval(x + turn * 2, y, 6, 7.5, ink, { line: 0 })];
      case "pin": return [oval(x, y, 14, 16, "white", { line: 0.7 }), oval(x, y, 3.8, 4.4, ink, { line: 0 })];
      case "half": return [blob([[x - 7, y - 2], [x + 7, y - 2], [x + 6, y + 6], [x, y + 9], [x - 6, y + 6]], ink, { line: 0 }), bar([[x - 10, y - 3], [x + 10, y - 3]], 4, ink)];
      case "arc": return [bar([[x - 10, y + 4], [x, y - 6], [x + 10, y + 4]], 5, ink)];
      case "squint": return [bar([[x - 9, y - 1], [x, y + 2], [x + 9, y - 1]], 5.5, ink)];
      default: return [oval(x, y, 6.2, 9, ink, { line: 0 }), oval(x + 1.6, y - 3.4, 2, 2.6, "white", { line: 0 })];
    }
  };
  const brows = eyes.map(([x], i) => {
    const s = i ? 1 : -1; // the inner end is towards the nose
    const y = cy - ry * 0.3 - f.brow[i]! * 0.9;
    return bar([[x + s * 11, y - f.tilt * 0.7], [x - s * 10, y + f.tilt * 0.9]], 5, ink);
  });
  const [mx, my] = [cx + turn * rx * 0.06, cy + ry * 0.52];
  const mouth: Shape[] = {
    smile: () => [bar([[mx - 18, my - 4], [mx, my + 6], [mx + 18, my - 4]], 5, ink)],
    grin: () => [blob([[mx - 22, my - 8], [mx + 22, my - 8], [mx + 12, my + 12], [mx - 12, my + 12]], look.mouth, { line: 0.8 }), box(mx - 14, my - 8, 28, 6, "white", { line: 0 })],
    flat: () => [bar([[mx - 12, my], [mx + 12, my]], 4.5, ink)],
    frown: () => [bar([[mx - 15, my + 6], [mx, my - 4], [mx + 15, my + 6]], 5, ink)],
    small_o: () => [oval(mx, my + 2, 7, 9, look.mouth, { line: 0.8 })],
    big_o: () => [oval(mx, my + 4, 14, 18, look.mouth, { line: 0.8 }), oval(mx, my + 14, 9, 6, look.blush, { line: 0 })],
    smirk: () => [bar([[mx - 14, my + 3], [mx + 2, my + 3], [mx + 18, my - 7]], 5, ink)],
    purse: () => [bar([[mx - 2, my], [mx + 12, my - 2]], 5, ink)],
  }[f.mouth]();
  const blush = f.blush ? [-1, 1].map((s) => oval(cx + s * rx * 0.62, cy + ry * 0.32, 13, 8, look.blush, { line: 0 })) : [];
  const n = turn || 1;
  const nose = bar([[cx + turn * 6, cy + ry * 0.1], [cx + turn * 6 + n * 8, cy + ry * 0.26], [cx + turn * 6 - n * 2, cy + ry * 0.29]], 4.2, look.nose);
  return { shapes: [...blush, nose, ...eyes.flatMap(eye), ...brows, ...mouth], eyes };
}

/** The cartoon head: hair, skull, features, glasses and hat. */
export function cartoonHead(spec: FigureSpec, look: FigureLook, st: FigureState): Head {
  const turn = st.look ?? st.facing;
  const rx = 50 * look.head * (spec.headW ?? 1);
  const ry = 62 * look.head * (spec.headH ?? 1);
  const cy = NECK_Y - ry + 12;
  const fx = turn * rx * 0.2;
  const locks = hair(spec, rx, ry, cy);
  const f = features(st.g.face, look, fx, cy, rx, ry, turn, st.g.blink);
  const skull = blob([[-rx, cy - ry * 0.1], [-rx * 0.78, cy - ry * 0.74], [0, cy - ry], [rx * 0.78, cy - ry * 0.74], [rx, cy - ry * 0.1], [rx * 0.82, cy + ry * 0.56], [rx * 0.34, cy + ry * 0.96], [-rx * 0.34, cy + ry * 0.96], [-rx * 0.82, cy + ry * 0.56]], spec.skin);
  const ears = [-1, 1].filter((s) => s !== turn).map((s) => oval(s * rx, cy + 6, 9, 13, spec.skin));
  const [my, w] = [cy + ry * 0.4, rx * 0.44];
  const glasses: Shape[] = spec.glasses ? f.eyes.flatMap(([x, y]): Shape[] => [{ p: [...ellipse(x, y, 19, 18, 24), [x + 19, y], ...ellipse(x, y, 14.5, 13.5, 24).reverse(), [x + 14.5, y]], c: look.ink, line: 0 }]).concat([bar([[f.eyes[0]![0] + 18, f.eyes[0]![1]], [f.eyes[1]![0] - 18, f.eyes[1]![1]]], 4, look.ink)]) : [];
  return {
    eyes: f.eyes,
    at: { x: 0, y: cy, kx: rx / 100, ky: ry / 125 },
    face: [...f.shapes, ...glasses],
    shapes: [
      ...locks.back, ...(spec.hairStyle === "bob" || spec.hairStyle === "long" ? [] : ears), skull,
      ...(spec.beard ? [blob([[-rx * 0.98, cy + ry * 0.1], [-rx * 0.5, cy + ry * 0.36], [0, cy + ry * 0.3], [rx * 0.5, cy + ry * 0.36], [rx * 0.98, cy + ry * 0.1], [rx * 0.8, cy + ry * 0.74], [0, cy + ry * 1.16], [-rx * 0.8, cy + ry * 0.74]], spec.hair, { line: 0.6 })] : []),
      ...f.shapes,
      ...(spec.moustache ? [blob([[fx - w, my + 10], [fx - w * 0.4, my - 4], [fx, my + 2], [fx + w * 0.4, my - 4], [fx + w, my + 10], [fx, my + 11]], spec.hair, { line: 0.4 })] : []),
      ...locks.top,
      ...glasses,
      ...(spec.hat ? hat(spec, rx, cy - ry, turn) : []),
    ],
  };
}

/** How a gesture moves a body: `up` for everything above the hips, `top` for the head. */
export function bending(g: Gesture, side: 1 | -1): { lift: (p: readonly Pt[]) => Pt[]; nod: (p: readonly Pt[]) => Pt[]; up: (s: readonly Shape[]) => Shape[]; top: (s: readonly Shape[]) => Shape[] } {
  // everything above the hips bends and drops as one; the head turns on top of that
  const lift = (p: readonly Pt[]): Pt[] => xform(p.map(([x, y]) => [x, y - HIP_Y] as const), 0, HIP_Y + g.crouch, g.lean * side);
  const nod = (p: readonly Pt[]): Pt[] => xform(p.map(([x, y]) => [x, y - NECK_Y] as const), g.head.dx * side, NECK_Y + g.head.dy, g.head.a * side);
  return { lift, nod, up: (s) => s.map((q) => ({ ...q, p: lift(q.p) })), top: (s) => s.map((q) => ({ ...q, p: lift(nod(q.p)) })) };
}

/** The whole person, in drawing order: `behind`, `body`, `head`, `front`. */
export function figureParts(spec: FigureSpec, look: FigureLook, st: FigureState): FigureParts {
  const { g } = st;
  const side: 1 | -1 = st.facing === -1 ? -1 : 1;
  const w = spec.width ?? 1;
  const sx = 44 * w;
  const { lift, nod, up, top } = bending(g, side);
  const arms = { main: armShapes(spec, look, g.main, side, g.lift, sx), off: armShapes(spec, look, g.off, -side as 1 | -1, g.lift, sx) };
  const h = (look.drawHead ?? cartoonHead)(spec, look, st);
  const body = torso(spec, g, side);
  const { worn } = spec;
  const chest: WearAt = { x: 0, y: NECK_Y + 4, kx: 0.58 * w, ky: 0.62 };
  return {
    behind: [...up(wearAt(worn?.back, chest)), ...top(h.behind ?? []), ...up([...(g.off.over ? [] : arms.off), ...(g.main.over ? [] : [...arms.main, ...(st.holds ? held(st.holds, g.main, side) : [])])])],
    body: [...body.legs, ...up([...body.upper, ...(spec.apron ? apron(spec.apron, w) : []), bar([[0, NECK_Y + 22], [0, NECK_Y - 8]], 34, spec.skin), ...(spec.scarf ? [blob([[-36, -420], [36, -420], [40, -396], [0, -386], [-40, -396]], spec.scarf), poly([[10, -396], [30, -398], [36, -330], [14, -328]], spec.scarf)] : []), ...wearAt(worn?.body, chest)])],
    head: top(worn?.head.length ? [...h.shapes, ...wearAt(worn.head, h.at), ...h.face] : h.shapes), // the face stays on top of a beard
    face: top(h.face),
    front: up([...(g.off.over ? arms.off : []), ...(g.main.over ? [...(st.holds ? held(st.holds, g.main, side) : []), ...arms.main] : [])]),
    neck: lift([[0, NECK_Y]])[0]!,
    eyes: lift(nod(h.eyes)),
    mainShoulder: lift([[sx * side, SHOULDER_Y]])[0]!,
  };
}
