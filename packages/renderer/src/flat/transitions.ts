// How one shot turns into the next. Each transition is pure data per frame: where the old and the new picture sit on
// screen, what they are cut to and how far they smear. The styles only have to draw that. Screen pixels, 1080 x 1920.
import { FRAME } from "./camera";
import { clamp, easeInOut, ellipse, easeOut, hash, lerp, rect, snap, type Pt } from "./geom";
import type { Role } from "./shapes";

export type TransKind =
  | "whip_x" | "whip_y" | "slam" | "split" | "strips" | "fall" | "portal" | "iris" | "spin" | "bars"
  /** the peaceful ones */
  | "dissolve" | "slide" | "rise" | "curtain" | "wipe"
  /** a style's own: the starburst, the paint, the lights going out */
  | "signature";

export interface Box { x: number; y: number; w: number; h: number }
export interface Transition { kind: TransKind; frames: number; dir: 1 | -1; seed: number; /** the thing on screen a portal opens in, or an iris opens from */ from: Box }

/** Where a picture sits: moved, scaled and turned about the middle of the frame. */
export interface Sit { x: number; y: number; s: number; a: number }
export interface TransLayer { pic: "from" | "to"; sit: Sit; /** only inside this outline, on screen */ clip?: readonly Pt[]; /** how far it smears, pixels */ smear?: Pt; /** ... or turns, radians */ swirl?: number; /** how solid it is, 0..1 */ alpha?: number }
export interface TransFrame { layers: readonly TransLayer[]; deco: readonly { p: readonly Pt[]; c: Role }[]; /** how far along, 0..1 */ u: number }

const [W, H] = [FRAME.w, FRAME.h];
const HOME: Sit = { x: 0, y: 0, s: 1, a: 0 };
export const FRAMES: Readonly<Record<TransKind, number>> = { whip_x: 9, whip_y: 9, slam: 10, split: 11, strips: 12, fall: 13, portal: 12, iris: 11, spin: 11, bars: 11, signature: 11, dissolve: 20, slide: 24, rise: 24, curtain: 26, wipe: 24 };
/** A style's own transition, taken slowly. */
export const CALM_SIGNATURE = 28;

/** Falls, hits, bounces once. */
const bounce = (u: number): number => (u < 0.5 ? (u / 0.5) ** 2 : 1 - 0.05 * (1 - ((u - 0.75) / 0.25) ** 2));

/** The frame to draw the old picture at: going into a thing on screen, that thing has to hold still. */
export const outgoing = (tr: Transition, cut: number, f: number): number => (tr.kind === "portal" ? cut : f);

/** The frame `n` frames after the cut; null once it is over. `signature` is the style's to draw. */
export function transitionAt(tr: Transition, n: number): TransFrame | null {
  if (n < 0 || n >= tr.frames) return null;
  const u = (n + 1) / (tr.frames + 1);
  const { dir } = tr;
  const done = (layers: readonly TransLayer[], deco: TransFrame["deco"] = []): TransFrame => ({ layers, deco, u });
  const e = snap(u);
  const speed = snap(Math.min(1, u + 0.06)) - snap(Math.max(0, u - 0.06));
  switch (tr.kind) {
    case "whip_x": {
      const smear: Pt = [dir * W * speed * 0.5, 0];
      return done([{ pic: "from", sit: { ...HOME, x: -dir * W * e }, smear }, { pic: "to", sit: { ...HOME, x: dir * W * (1 - e) }, smear }]);
    }
    case "whip_y": {
      const smear: Pt = [0, dir * H * speed * 0.4];
      return done([{ pic: "from", sit: { ...HOME, y: -dir * H * e }, smear }, { pic: "to", sit: { ...HOME, y: dir * H * (1 - e) }, smear }]);
    }
    case "slam": { // the new picture drops in like a card and the old one is knocked away
      const k = bounce(u);
      const y = -H * 1.06 * (1 - k);
      return done([{ pic: "from", sit: { x: 0, y: 170 * k, s: 1 - 0.06 * k, a: dir * 0.05 * k } }, { pic: "to", sit: { x: 0, y, s: 1, a: 0 }, ...(u < 0.5 ? { smear: [0, 90] as const } : {}) }],
        u < 0.9 ? [{ p: rect(-20, y + H - 6, W + 40, 26), c: "dark" }] : []);
    }
    case "split": { // torn along a slant, the halves fly apart
      const go = easeOut(u) ** 1.4 * 1250;
      const [l, r] = [H / 2 + dir * 260, H / 2 - dir * 260];
      const a = Math.atan2(r - l, W);
      const [nx, ny] = [Math.sin(a) * go, -Math.cos(a) * go];
      const half = (s: 1 | -1): TransLayer => ({ pic: "from", sit: { ...HOME, x: s * nx, y: s * ny }, clip: (s === 1 ? [[0, -20], [W, -20], [W, r], [0, l]] : [[0, l], [W, r], [W, H + 20], [0, H + 20]] as Pt[]).map(([x, y]) => [x! + s * nx, y! + s * ny] as const) });
      return done([{ pic: "to", sit: { ...HOME, s: 1.14 - 0.14 * easeOut(u) } }, half(1), half(-1)]);
    }
    case "strips": { // blinds, one after another, from above and below by turns
      const N = 5;
      const strip = (i: number): TransLayer[] => {
        const k = easeOut(clamp((u * 1.5 - (dir > 0 ? i : N - 1 - i) * 0.12) / 0.9));
        if (k <= 0) return [];
        const y = (i % 2 ? 1 : -1) * H * (1 - k);
        return [{ pic: "to", sit: { ...HOME, y }, clip: rect((i * W) / N - 1, Math.max(0, y), W / N + 2, H - Math.abs(y)) }];
      };
      return done([{ pic: "from", sit: { ...HOME, s: 1 + 0.05 * u } }, ...Array.from({ length: N }, (_, i) => strip(i)).flat()]);
    }
    case "fall": return done([{ pic: "to", sit: { ...HOME, s: 1.08 - 0.08 * easeOut(u) } }, { pic: "from", sit: { x: dir * 190 * u, y: H * 1.45 * u * u, s: 1 - 0.1 * u, a: dir * 0.62 * u * u } }]);
    case "portal": { // into the phone, or the picture on the wall, and out at the next place
      const k = u * u * (3 - 2 * u);
      const { from: f } = tr;
      const h0 = Math.max(f.h, (f.w * H) / W, 60);
      const h = h0 * Math.pow(H / h0, k);
      const g = h / h0;
      // towards the middle, but never so far that the old picture shows its edge
      const aimed = (mid: number, size: number): { at: number; shift: number } => {
        const most = ((g - 1) * size) / 2;
        const shift = clamp(lerp(mid, size / 2, k) - size / 2 - (mid - size / 2) * g, -most, most);
        return { shift, at: size / 2 + shift + (mid - size / 2) * g };
      };
      const [px, py] = [aimed(f.x + f.w / 2, W), aimed(f.y + f.h / 2, H)];
      const [cx, cy] = [lerp(px.at, W / 2, k ** 6), lerp(py.at, H / 2, k ** 6)];
      const s = h / H;
      const [w0, hh] = [f.w * g, f.h * g];
      const clip = k > 0.97 ? rect(0, 0, W, H) : rect(cx - Math.min(w0, h * (W / H)) / 2, cy - Math.min(hh, h) / 2, Math.min(w0, h * (W / H)), Math.min(hh, h));
      return done([{ pic: "from", sit: { x: px.shift, y: py.shift, s: g, a: 0 } }, { pic: "to", sit: { x: cx - W / 2, y: cy - H / 2, s, a: 0 }, clip }]);
    }
    case "iris": {
      const [cx, cy] = [tr.from.x + tr.from.w / 2, tr.from.y + tr.from.h / 2];
      const r = 30 + 2300 * Math.pow(u, 1.8);
      return done([{ pic: "from", sit: HOME }, { pic: "to", sit: { ...HOME, s: 1.1 - 0.1 * easeOut(u) }, clip: ellipse(cx, cy, r, r, 60) }],
        [[1.16, 1.07, "accent"], [1.07, 1, "accent3"]].map(([o, i, c]) => ({ p: [...ellipse(cx, cy, r * (o as number), r * (o as number), 60), [cx + r * (o as number), cy] as const, [cx + r * (i as number), cy] as const, ...ellipse(cx, cy, r * (i as number), r * (i as number), 60).reverse()], c: c as Role })));
    }
    case "spin": {
      const first = u < 0.5;
      const k = first ? (u * 2) ** 2 : (2 - u * 2) ** 2;
      return done([{ pic: first ? "from" : "to", sit: { ...HOME, s: 1 + 2 * k, a: (first ? 1 : -1) * dir * 0.95 * k }, swirl: 0.34 * k }]);
    }
    case "bars": { // slanted bars sweep by and the next place is behind them
      const slant = 320;
      const at = (q: number): number => lerp(-900, W + 900, q);
      const x = at(u);
      const edge = (b: number): Pt[] => [[b + slant / 2, -20], [b - slant / 2, H + 20]];
      const clip: Pt[] = dir > 0 ? [[-40, -20], ...edge(x), [-40, H + 20]] : [[W + 40, -20], ...edge(W - x).map(([px, py]) => [px, py] as const), [W + 40, H + 20]];
      const band = (o: number, w: number, c: Role) => { const b = dir > 0 ? x + o : W - x - o - w; return { p: [[b + slant / 2, -20], [b + w + slant / 2, -20], [b + w - slant / 2, H + 20], [b - slant / 2, H + 20]] as Pt[], c }; };
      return done([{ pic: "from", sit: HOME }, { pic: "to", sit: HOME, clip }], [band(-30, 210, "accent"), band(180, 130, "accent3"), band(310, 80, "accent2"), band(470, 40, "accent")]);
    }
    case "dissolve": return done([{ pic: "from", sit: HOME }, { pic: "to", sit: HOME, alpha: easeInOut(u) }]);
    case "slide": case "rise": { // the next page slides over this one, which gives way a little
      const k = easeInOut(u);
      const at = (d: number): Sit => (tr.kind === "slide" ? { ...HOME, x: dir * W * d } : { ...HOME, y: H * d });
      return done([{ pic: "from", sit: at(-0.28 * k) }, { pic: "to", sit: at(1 - k) }]);
    }
    case "curtain": { // the old picture parts down the middle, like the curtains of a small theatre
      const go = easeInOut(u) * (W / 2 + 40);
      const half = (s: 1 | -1): TransLayer => ({ pic: "from", sit: { ...HOME, x: s * go }, clip: rect(s < 0 ? -40 - go : W / 2 + go, -40, W / 2 + 40, H + 80) });
      return done([{ pic: "to", sit: HOME }, half(-1), half(1)]);
    }
    case "wipe": {
      const x = lerp(-260, W + 260, easeInOut(u));
      const clip: Pt[] = dir > 0 ? [[-60, -60], [x + 180, -60], [x - 180, H + 60], [-60, H + 60]] : [[W + 60, -60], [W - x - 180, -60], [W - x + 180, H + 60], [W + 60, H + 60]];
      return done([{ pic: "from", sit: HOME }, { pic: "to", sit: HOME, clip }]);
    }
    default: return done([{ pic: "from", sit: HOME }, { pic: "to", sit: HOME }]);
  }
}

/** A clip edge as torn paper or a loaded brush would leave it. */
export const ragged = (p: readonly Pt[], amount: number, seed: number): Pt[] => p.flatMap(([x, y], i) => {
  const [x1, y1] = p[(i + 1) % p.length]!;
  const n = Math.max(1, Math.round(Math.hypot(x1 - x, y1 - y) / 46));
  return Array.from({ length: n }, (_, j) => [lerp(x, x1, j / n) + (hash(i, j, seed) - 0.5) * amount, lerp(y, y1, j / n) + (hash(i, j, seed + 1) - 0.5) * amount] as const);
});
