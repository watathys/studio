// Turns a flat picture into palette-knife strokes: big planes first, then smaller strokes only where the painting still
// differs from the picture, and never across the edge of a shape. Ported to TypeScript from Lemo-Opuscar's impasto demo
// engine (plate.js), MIT, (c) 2026 SecondFirst Pty Ltd, trading as LemoLab; see THIRD_PARTY_NOTICES.md.
import { rng, type Pt } from "../flat/geom";
import { BRUSH, DAB, KNIFE, Strokes, type Rgb } from "./engine";

type Ctx2d = OffscreenCanvasRenderingContext2D;
export interface Region { x: number; y: number; w: number; h: number }
export interface PaintStyle {
  /** the way the knife runs, degrees; without it strokes follow the edges */
  dir?: number;
  type?: typeof KNIFE | typeof BRUSH | typeof DAB;
  /** biggest stroke radius, units */
  maxR?: number;
  /** below 1 = painted more closely */
  detail?: number;
  hgt?: number;
  /** how much colours wander from stroke to stroke */
  jit?: number;
}
export type Fill = string | CanvasGradient;

const ALPHA_IN = 200; // an id pixel this solid belongs to its shape; softer ones are edge and take a neighbour's id
const COLOR_WANDER = 0.025;

const trace = (ctx: Ctx2d, pts: readonly Pt[]): void => {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};

/** The flat picture to paint from, and which shape owns every pixel. `scale` is pixels per unit. */
export class Picture {
  readonly pw: number;
  readonly ph: number;
  readonly ctx: Ctx2d;
  private readonly owner: Ctx2d;
  readonly styles: (PaintStyle | null)[] = [null];

  constructor(readonly region: Region, readonly scale: number) {
    this.pw = Math.ceil(region.w * scale);
    this.ph = Math.ceil(region.h * scale);
    const layer = (): Ctx2d => {
      const ctx = new OffscreenCanvas(this.pw, this.ph).getContext("2d", { willReadFrequently: true })!;
      ctx.setTransform(scale, 0, 0, scale, -region.x * scale, -region.y * scale);
      return ctx;
    };
    this.ctx = layer();
    this.owner = layer();
  }

  fill(pts: readonly Pt[], fill: Fill, style: PaintStyle = {}): void {
    const id = this.styles.push(style) - 1;
    trace(this.ctx, pts);
    this.ctx.fillStyle = fill;
    this.ctx.fill();
    trace(this.owner, pts);
    this.owner.fillStyle = `rgb(${id & 255},${(id >> 8) & 255},${(id >> 16) & 255})`;
    this.owner.fill();
  }

  /** Light or shade over what is already there; shapes keep their edges. */
  tint(fill: Fill, how: GlobalCompositeOperation, alpha = 1): void {
    const { ctx, region: r } = this;
    // drawn through a copy of the picture, so nothing lands where nothing was painted
    const copy = new OffscreenCanvas(this.pw, this.ph);
    copy.getContext("2d")!.drawImage(ctx.canvas, 0, 0);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = how;
    ctx.fillStyle = fill;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(copy, 0, 0);
    ctx.restore();
  }

  colors(): Uint8ClampedArray { return this.ctx.getImageData(0, 0, this.pw, this.ph).data; }

  /** The shape at every pixel, 0 = none. */
  owners(): Int32Array {
    const { pw: W, ph: H } = this;
    const d = this.owner.getImageData(0, 0, W, H).data;
    const ids = new Int32Array(W * H);
    for (let i = 0; i < ids.length; i++) {
      const k = d[i * 4]! | (d[i * 4 + 1]! << 8) | (d[i * 4 + 2]! << 16);
      ids[i] = d[i * 4 + 3]! > ALPHA_IN && k < this.styles.length ? k : d[i * 4 + 3]! < 100 ? 0 : -1;
    }
    for (let i = 0; i < ids.length; i++) if (ids[i] === -1) ids[i] = Math.max(0, ids[i - 1] ?? 0, ids[i - W] ?? 0);
    return ids;
  }
}

/** Sums over any box of one channel in constant time. */
function boxMeans(lum: Float32Array, W: number, H: number): (x: number, y: number, r: number) => number {
  const I = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) for (let x = 0, row = 0; x < W; x++) {
    row += lum[y * W + x]!;
    I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1]! + row;
  }
  const clip = (v: number, hi: number) => Math.min(hi, Math.max(0, v));
  return (x, y, r) => {
    const [x0, y0, x1, y1] = [clip(Math.floor(x - r), W), clip(Math.floor(y - r), H), clip(Math.ceil(x + r + 1), W), clip(Math.ceil(y + r + 1), H)];
    return (I[y1 * (W + 1) + x1]! - I[y0 * (W + 1) + x1]! - I[y1 * (W + 1) + x0]! + I[y0 * (W + 1) + x0]!) / Math.max(1, (x1 - x0) * (y1 - y0));
  };
}

// where a stroke's footprint is checked against its shape, in half lengths and half widths
const FOOTPRINT: readonly Pt[] = [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0], [0.5, 1], [-0.5, -1], [0.5, -1], [-0.5, 1]];

export interface PaintOptions { /** stroke radii in picture pixels, coarse to fine */ radii: readonly number[]; seed: number; /** mean colour error (0..255) a cell may keep */ tolerance?: number; /** when a stroke goes down, seconds */ app?: (x: number, y: number, level: number) => number }

export function paintPicture(pic: Picture, o: PaintOptions): Strokes {
  const out = new Strokes(8192);
  const { pw: W, ph: H, scale, region } = pic;
  const tolerance = o.tolerance ?? 15;
  const rnd = rng(o.seed);
  const ids = pic.owners();
  const want = pic.colors();
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? -1 : ids[(y | 0) * W + (x | 0)]!);
  const lum = new Float32Array(W * H);
  for (let i = 0; i < lum.length; i++) lum[i] = want[i * 4]! * 0.3 + want[i * 4 + 1]! * 0.59 + want[i * 4 + 2]! * 0.11;
  const mean = boxMeans(lum, W, H);
  const edge = (x: number, y: number, s: number): { a: number; m: number } => {
    const [gx, gy] = [mean(x + s, y, s) - mean(x - s, y, s), mean(x, y + s, s) - mean(x, y - s, s)];
    return { a: Math.atan2(gy, gx) + Math.PI / 2, m: Math.hypot(gx, gy) };
  };
  /** mean colour round a point, of its own shape only */
  const colorAt = (x: number, y: number, r: number, id: number): Rgb => {
    const s = [0, 0, 0, 0];
    const step = Math.max(1, r / 3);
    for (let dy = -r; dy <= r; dy += step) for (let dx = -r; dx <= r; dx += step) {
      if (at(x + dx, y + dy) !== id) continue;
      const i = (((y + dy) | 0) * W + ((x + dx) | 0)) * 4;
      for (let c = 0; c < 3; c++) s[c]! += want[i + c]!;
      s[3]!++;
    }
    const i = ((y | 0) * W + (x | 0)) * 4;
    return s[3] ? [s[0]! / s[3]!, s[1]! / s[3]!, s[2]! / s[3]!] : [want[i]!, want[i + 1]!, want[i + 2]!];
  };
  const painted = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true })!;

  o.radii.forEach((R, level) => {
    const cur = painted.getImageData(0, 0, W, H).data;
    const last = level === o.radii.length - 1;
    const step = Math.max(1, R * 0.8);
    const sub = Math.max(1, (step / 5) | 0);
    const spots: [number, number, number][] = [];
    for (let gy = 0; gy < H; gy += step) for (let gx = 0; gx < W; gx += step) {
      let [err, n, worst, bx, by] = [0, 0, -1, 0, 0];
      for (let y = gy | 0; y < Math.min(H, (gy + step) | 0); y += sub) for (let x = gx | 0; x < Math.min(W, (gx + step) | 0); x += sub) {
        const i = y * W + x;
        if (!ids[i]) continue;
        const j = i * 4;
        const e = cur[j + 3]! < 128 ? 255 : (Math.abs(cur[j]! - want[j]!) + Math.abs(cur[j + 1]! - want[j + 1]!) + Math.abs(cur[j + 2]! - want[j + 2]!)) / 3;
        err += e;
        n++;
        if (e > worst) [worst, bx, by] = [e, x, y];
      }
      if (!n || (level === 0 && n < 3)) continue;
      const id = ids[by * W + bx]!;
      const p = pic.styles[id];
      if (!p || (R > (p.maxR ?? 1e9) * scale && !last)) continue;
      if (level > 0 && err / n < tolerance * (p.detail ?? 1)) continue;
      const k = level ? 0.3 : 1; // the first layer sits on its grid, later ones go where it is worst
      const [cx, cy] = [gx + step * (0.3 + rnd() * 0.4), gy + step * (0.3 + rnd() * 0.4)].map((v, i) => v * k + [bx, by][i]! * (1 - k)) as [number, number];
      spots.push(at(cx, cy) === id ? [cx, cy, id] : [bx, by, id]);
    }
    for (let i = spots.length - 1; i > 0; i--) {
      const j = (rnd() * (i + 1)) | 0;
      [spots[i], spots[j]] = [spots[j]!, spots[i]!];
    }
    for (const [cx, cy, id] of spots) {
      const p = pic.styles[id]!;
      const type = p.type ?? KNIFE;
      const r = R * (level ? 0.8 + rnd() * 0.45 : 0.75 + rnd() * 0.7);
      const e = edge(cx, cy, Math.max(1.5, r * 0.8));
      const ang = (p.dir !== undefined ? (p.dir * Math.PI) / 180 : e.m > 2 ? e.a : (rnd() - 0.5) * 1.2) + (rnd() - 0.5) * 0.45;
      const [ca, sa] = [Math.cos(ang), Math.sin(ang)];
      let len = r * (type === DAB ? 1.3 : 1.7 + rnd() * 1.4);
      let wid = r * (type === DAB ? 1.1 : 0.95 + rnd() * 0.5);
      const fits = () => FOOTPRINT.every(([a, b]) => {
        const [u, v] = [a * len * 0.46, b * wid * 0.45];
        const g = at(cx + ca * u - sa * v, cy + sa * u + ca * v);
        return g === id || g === -1;
      });
      let ok = fits();
      for (let i = 0; !ok && i < 6; i++) {
        if (len > wid * 1.2) len *= 0.72;
        else wid *= 0.78;
        ok = fits();
      }
      if (!ok && !last) continue;
      if (!ok) [len, wid] = [Math.max(len, 2), Math.max(wid, 1.6)];
      const cr = Math.max(1, Math.min(len, wid) * 0.35);
      const [ex, ey] = [cx + ca * len * 0.45, cy + sa * len * 0.45];
      const here = colorAt(cx, cy, cr, id);
      const there = at(ex, ey) === id ? colorAt(ex, ey, cr, id) : here;
      const jit = p.jit ?? 0.06;
      const gain = 1 + (rnd() - 0.5) * jit * 2;
      const hue = [0, 1, 2].map(() => (rnd() - 0.5) * COLOR_WANDER * (jit / 0.06));
      const mixed = (c: Rgb, k: number): Rgb => c.map((v, i) => Math.min(1, Math.max(0, (v / 255) * k + hue[i]!))) as unknown as Rgb;
      const c = mixed(here, gain);
      painted.save();
      painted.translate(cx, cy);
      painted.rotate(ang);
      painted.fillStyle = `rgb(${c.map((v) => v * 255).join(",")})`;
      painted.fillRect(-len / 2, -wid / 2, len * 0.95, wid * 0.92);
      painted.restore();
      const [x, y] = [region.x + cx / scale, region.y + cy / scale];
      out.push({ x, y, ang, len: len / scale, wid: wid / scale, c, c2: mixed(there, gain + (rnd() - 0.5) * jit), seed: rnd() * 1000, type, hgt: (p.hgt ?? 1) * (0.8 + rnd() * 0.4) * (1 - level * 0.06), app: o.app?.(x, y, level) ?? 0, skew: type === KNIFE ? (rnd() - 0.5) * 1.1 : 0 });
    }
  });
  return out;
}
