// Paints one shot: its far layer, its near layer and its things, each once, as strokes sized for that shot's framing, and
// its people again and again as they move, on twos, the way a film is painted on glass.
import { gestureOf, type Actor } from "../flat/act";
import { FRAME, layerCam, LAYERS, type FlatCam } from "../flat/camera";
import { mix, paint, rgba, scale, tone } from "../flat/color";
import { figureParts, type FigureSpec } from "../flat/figure";
import { BLOCK } from "../flat/fonts";
import { foregroundOf } from "../flat/foreground";
import { bounds, hash, type Pt } from "../flat/geom";
import { clothed, dressFigure, looksLike } from "../flat/dress";
import { PROP_UNIT, type FlatCast, type FlatShot } from "../flat/plan";
import type { FlatProp } from "../flat/props";
import { box, type Shape } from "../flat/shapes";
import { fitText, measurer } from "../flat/text";
import { CAST_BY_ID, EXTRAS } from "./cast";
import type { Affine, Batch, Impasto } from "./engine";
import { paintPicture, Picture, type PaintStyle, type Region } from "./painter";
import { GLOW, LOOK, PALETTE, SKIES, TONES } from "./palette";

const RES = 0.75; // picture pixels per screen pixel
const MAX_PIXELS = 3.2e6;
const SET_RADII = [40, 20, 10, 5, 2.6] as const;
const FIGURE_RADII = [13, 6, 2.8] as const;
const FIGURE_RES = 0.5; // people are painted 12 times a second, so a little broader
/** The painting goes down in about this long when a place is new. */
export const LAY_SECONDS = 0.42;

const STANDING = gestureOf("rest", "neutral");

/** Strokes over the picture they were painted from, which shows through any crack. */
export interface Painted { strokes: Batch; base: WebGLTexture; region: Region; /** fine marks laid over the strokes: the eyes */ top?: WebGLTexture }
/** One line of a sign, about its own middle. */
export interface Line { tex: WebGLTexture; w: number; h: number; x: number; y: number }
export interface Plates { shot: FlatShot; back: Painted; mid: Painted | null; /** furniture in front of the people */ front: Painted | null; props: Painted[]; lines: Line[]; near: Painted | null; /** background people, painted once: they bob like paper puppets */ extras: Painted[]; /** how large people get on screen */ zoom: number }

/** Everything the layer's camera sees during the shot. */
function seen(shot: FlatShot, depth: number): { region: Region; zoom: number } {
  let [x0, y0, x1, y1, zoom] = [Infinity, Infinity, -Infinity, -Infinity, 0];
  // often enough to catch every jump of the view, and a little past the end for the way out
  for (let i = 0; i <= 40; i++) {
    const c: FlatCam = layerCam(shot.cam(shot.a + ((shot.b + 0.5 - shot.a) * i) / 40), depth);
    const [co, si] = [Math.cos(c.roll), Math.sin(c.roll)];
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const [qx, qy] = [(sx * FRAME.w) / 2 / c.zoom, (sy * FRAME.h) / 2 / c.zoom];
      const [x, y] = [c.x + qx * co + qy * si, c.y - qx * si + qy * co];
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }
    zoom = Math.max(zoom, c.zoom);
  }
  const pad = 40;
  return { region: { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 }, zoom };
}
const sized = (r: Region, zoom: number): number => Math.min(zoom * RES, Math.sqrt(MAX_PIXELS / (r.w * r.h)));

const styleOf = (s: Shape): PaintStyle => {
  const b = bounds(s.p);
  const big = Math.min(b.x1 - b.x0, b.y1 - b.y0);
  return { ...(s.dir !== undefined ? { dir: s.dir } : {}), maxR: Math.max(5, big * 0.3), jit: big > 300 ? 0.1 : 0.06 };
};

export class Painter {
  constructor(private readonly gl: Impasto) {}

  drop(q: Painted): void {
    this.gl.free(q.strokes);
    for (const t of [q.base, q.top]) if (t) this.gl.freeTexture(t);
  }

  free(p: Plates): void {
    const drop = (q: Painted | null) => { if (q) this.drop(q); };
    [p.back, p.mid, p.front, p.near, ...p.props, ...p.extras].forEach(drop);
    p.lines.forEach((l) => this.gl.freeTexture(l.tex));
  }

  plates(shot: FlatShot): Plates {
    const far = seen(shot, LAYERS.back);
    const near = seen(shot, LAYERS.mid);
    const stage = seen(shot, 1);
    const t = TONES[shot.light];
    return {
      shot,
      back: this.back(shot, far.region, far.zoom),
      mid: shot.set.mid.length || shot.set.board?.layer === "mid" ? this.layer(shot, near.region, near.zoom) : null,
      front: shot.set.front?.length ? this.front(shot, stage.region, stage.zoom) : null,
      extras: shot.extras.map((e, i) => this.figure(EXTRAS[e.who]!, STANDING, e.facing, undefined, (c) => mix(tone(c, t, 0.9), scale(t.tint, 0.5), 0.15), (stage.zoom * e.h) / PROP_UNIT, shot.seed + i * 31)),
      props: shot.props.map((p, i) => this.shapes(p.def.draw(), stage.zoom * p.k, (s) => (s.lit ? paint(PALETTE, s.c) : tone(paint(PALETTE, s.c), t, 0.6)), shot.seed + 900 + i)),
      lines: this.sign(shot, near.zoom),
      near: this.near(shot),
      zoom: stage.zoom,
    };
  }

  /** One drawing of one of the cast, in their own units: feet at (0, 0). */
  actor(shot: FlatShot, who: FlatCast, a: Actor, holds: FlatProp | undefined, zoom: number, seed: number): Painted | null {
    const def = CAST_BY_ID[looksLike(who)];
    return def ? this.figure(clothed(def.spec, who, dressFigure), a.g, a.facing, holds, (q) => tone(q, TONES[shot.light], 0.45), zoom, seed, a.look) : null;
  }

  private figure(spec: FigureSpec, g: Actor["g"], facing: -1 | 0 | 1, holds: FlatProp | undefined, dim: (hex: string) => string, zoom: number, seed: number, look: -1 | 0 | 1 = facing): Painted {
    const parts = figureParts(spec, LOOK, { g, facing, look, ...(holds ? { holds } : {}) });
    const color = (s: Shape) => (s.lit ? paint(PALETTE, s.c) : dim(paint(PALETTE, s.c)));
    // the eyes are laid on last, unless a hand or a thing is in front of the face
    return this.shapes([...parts.behind, ...parts.body, ...parts.head, ...parts.front], zoom * FIGURE_RES, color, seed, { top: parts.face, over: parts.front });
  }

  /** What stands close to the lens, dark, in screen pixels. */
  private near(shot: FlatShot): Painted | null {
    const all = foregroundOf(shot.set, shot.seed % 2 ? 1 : -1, shot.seed, !!(shot.sign || shot.title));
    const t = TONES[shot.light];
    return all.length ? this.shapes(all, 0.6, (s) => (s.lit ? paint(PALETTE, s.c) : mix(tone(paint(PALETTE, s.c), t), "#1a1428", 0.62)), shot.seed + 77) : null;
  }

  private finish(pic: Picture, radii: readonly number[], seed: number, laid: boolean, over: { top?: OffscreenCanvas } = {}): Painted {
    const r = pic.region;
    // a new place is painted from the middle outwards, big planes first
    const app = laid ? (x: number, y: number, level: number) => LAY_SECONDS * (0.55 * Math.hypot((x - r.x) / r.w - 0.5, (y - r.y) / r.h - 0.5) + 0.12 * level + 0.12 * hash(x, y, 3)) : undefined;
    const strokes = paintPicture(pic, { radii, seed, ...(app ? { app } : {}) });
    const { gl } = this;
    return { strokes: gl.batch(strokes.data().slice()), base: gl.texture(pic.ctx.canvas), region: r, ...(over.top ? { top: gl.texture(over.top) } : {}) };
  }

  private color(shot: FlatShot): (s: Shape) => string {
    const t = TONES[shot.light];
    return (s) => (s.lit ? paint(PALETTE, s.c) : tone(paint(PALETTE, s.c), t));
  }

  private lamps(shot: FlatShot, pic: Picture, dx = 0): void {
    const k = GLOW[shot.light];
    const dark = shot.light === "dusk" || shot.light === "night";
    for (const l of shot.set.lamps) {
      if (!l.always && !dark) continue;
      const g = pic.ctx.createRadialGradient(l.x + dx, l.y, 10, l.x + dx, l.y, l.r * 1.15);
      g.addColorStop(0, rgba("#ffcf74", 0.85 * k));
      g.addColorStop(0.45, rgba("#f2963c", 0.4 * k));
      g.addColorStop(1, rgba("#f2963c", 0));
      pic.tint(g, dark ? "screen" : "soft-light", dark ? 0.62 : 1);
    }
  }

  private back(shot: FlatShot, region: Region, zoom: number): Painted {
    const { set } = shot;
    const pic = new Picture(region, sized(region, zoom));
    const color = this.color(shot);
    for (const s of set.bg) {
      const b = bounds(s.p);
      const g = pic.ctx.createLinearGradient(0, b.y0, 0, b.y1);
      const big = b.x1 - b.x0 > 900 && b.y1 - b.y0 > 400;
      if (s.c === "sky") {
        const [top, low, horizon] = SKIES[shot.light];
        g.addColorStop(0.1, top); g.addColorStop(0.62, low); g.addColorStop(1, horizon);
      } else {
        const c = color(s);
        const ground = b.y0 > 1000;
        g.addColorStop(0, ground ? scale(mix(c, "#ffe2a8", 0.12), 1.04) : mix(scale(c, 0.74), "#4a3a78", 0.16));
        g.addColorStop(1, ground ? mix(scale(c, 0.6), "#2c2450", 0.22) : mix(c, "#ffe2a8", 0.1));
      }
      pic.fill(s.p, big ? g : color(s), { ...styleOf(s), jit: big ? 0.11 : 0.07, ...(big ? { detail: 2 } : {}) });
    }
    for (const q of set.panes ?? []) {
      const g = pic.ctx.createLinearGradient(0, q.y, 0, q.y + q.h);
      SKIES[shot.light].forEach((c, i) => g.addColorStop(i / 2, c));
      const s = box(q.x, q.y, q.w, q.h, "sky", { dir: 0 });
      pic.fill(s.p, g, styleOf(s));
    }
    for (const s of set.back) pic.fill(s.p, color(s), styleOf(s));
    this.boards(shot, pic, "back", color);
    if (shot.set.outdoor && shot.light === "golden") {
      const g = pic.ctx.createLinearGradient(0, 500, 0, 1500);
      g.addColorStop(0, rgba("#ffb454", 0)); g.addColorStop(0.7, rgba("#ffb454", 0.55)); g.addColorStop(1, rgba("#ffb454", 0.1));
      pic.tint(g, "soft-light");
    }
    this.lamps(shot, pic);
    return this.finish(pic, SET_RADII, shot.seed + 1, true);
  }

  private layer(shot: FlatShot, region: Region, zoom: number): Painted {
    const pic = new Picture(region, sized(region, zoom));
    const color = this.color(shot);
    for (const s of shot.set.mid) pic.fill(s.p, color(s), styleOf(s));
    this.boards(shot, pic, "mid", color);
    this.lamps(shot, pic);
    return this.finish(pic, SET_RADII, shot.seed + 2, true);
  }

  private front(shot: FlatShot, region: Region, zoom: number): Painted {
    const pic = new Picture(region, sized(region, zoom));
    const color = this.color(shot);
    for (const s of shot.set.front ?? []) pic.fill(s.p, color(s), styleOf(s));
    return this.finish(pic, SET_RADII, shot.seed + 3, true);
  }

  private boards(shot: FlatShot, pic: Picture, layer: "back" | "mid", color: (s: Shape) => string): void {
    const b = shot.set.board;
    if (b?.layer === layer && !shot.sign) for (const s of b.idle ?? []) pic.fill(s.p, color(s), styleOf(s));
  }

  /** The words of a sign, laid over the paint so they stay sharp; a line at a time, so they can slap on. */
  private sign(shot: FlatShot, zoom: number): Line[] {
    const b = shot.set.board;
    if (!shot.sign || !b) return [];
    const k = Math.min(1.6, Math.max(0.8, zoom));
    const font = (px: number) => `900 ${px}px ${BLOCK}`;
    const probe = new OffscreenCanvas(8, 8).getContext("2d")!;
    const fit = fitText(shot.sign.toUpperCase(), b.w * 0.86, b.h * 0.8, measurer(probe, font));
    return fit.lines.map((line, i) => {
      const [w, h] = [b.w * 1.05, fit.size * 1.5];
      const ctx = new OffscreenCanvas(Math.ceil(w * k), Math.ceil(h * k)).getContext("2d")!;
      ctx.scale(k, k);
      ctx.font = font(fit.size);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = shot.light === "night" || shot.light === "dusk" ? "#ffe6a0" : PALETTE.accentD!; // lit after dark
      ctx.fillText(line, w / 2, h / 2 + fit.size * 0.04);
      return { tex: this.gl.texture(ctx.canvas), w, h, x: b.x + b.w / 2, y: b.y + b.h / 2 + (i - (fit.lines.length - 1) / 2) * fit.size * 1.12 };
    });
  }

  private shapes(shapes: readonly Shape[], zoom: number, color: (s: Shape) => string, seed: number, o: { top?: readonly Shape[]; over?: readonly Shape[] } = {}): Painted {
    const b = shapes.map((s) => bounds(s.p)).reduce((p, q) => ({ x0: Math.min(p.x0, q.x0), y0: Math.min(p.y0, q.y0), x1: Math.max(p.x1, q.x1), y1: Math.max(p.y1, q.y1) }));
    const region: Region = { x: b.x0 - 6, y: b.y0 - 6, w: b.x1 - b.x0 + 12, h: b.y1 - b.y0 + 12 };
    const pic = new Picture(region, sized(region, zoom));
    for (const s of shapes) {
      const c = color(s);
      const q = bounds(s.p);
      // lit from the upper left, violet in the shade
      const g = pic.ctx.createLinearGradient(q.x0, q.y0, q.x0 + (q.x1 - q.x0) * 0.9 + 1, q.y0 + (q.y1 - q.y0) * 0.5);
      g.addColorStop(0, scale(mix(c, "#ffe6b4", 0.16), 1.06));
      g.addColorStop(0.5, c);
      g.addColorStop(1, mix(scale(c, 0.7), "#3a2a5c", 0.16));
      // a thin dark seam keeps an arm readable over a body of the same colour
      if ((s.line ?? 1) > 0) pic.fill(outset(s.p, 1.6), mix(scale(c, 0.5), "#2c2042", 0.3), { maxR: 3 });
      pic.fill(s.p, s.lit ? c : g, { ...styleOf(s), hgt: 1.15 });
    }
    const overlay = (fine: readonly Shape[]): OffscreenCanvas => {
      const k = pic.scale * 1.4;
      const canvas = new OffscreenCanvas(Math.ceil(region.w * k), Math.ceil(region.h * k));
      const ctx = canvas.getContext("2d")!;
      ctx.setTransform(k, 0, 0, k, -region.x * k, -region.y * k);
      for (const s of fine) {
        ctx.beginPath();
        s.p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fillStyle = color(s);
        ctx.fill();
      }
      // whatever passes in front of the face hides its features
      ctx.globalCompositeOperation = "destination-out";
      for (const s of o.over ?? []) {
        ctx.beginPath();
        s.p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        ctx.fill();
      }
      return canvas;
    };
    return this.finish(pic, FIGURE_RADII, seed, false, o.top ? { top: overlay(o.top) } : {});
  }
}

/** Every point pushed away from the middle by `d`. */
function outset(pts: readonly Pt[], d: number): Pt[] {
  const area = pts.reduce((a, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]!; return a + x * v - u * y; }, 0);
  const s = area > 0 ? 1 : -1;
  return pts.map(([x, y], i) => {
    const a = pts[(i + pts.length - 1) % pts.length]!;
    const b = pts[(i + 1) % pts.length]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [x + ((b[1] - a[1]) / l) * d * s, y - ((b[0] - a[0]) / l) * d * s] as const;
  });
}
