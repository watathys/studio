// Paper cutout's paint: everything is a printed piece of paper with a scissor edge, laid on torn sheets, moved by hand.
import { FRAME } from "../flat/camera";
import { mix, paint, rgb, tone, type Palette, type Tone } from "../flat/color";
import { figureParts, type FigureLook, type FigureSpec } from "../flat/figure";
import { MONO } from "../flat/fonts";
import { bounds, clamp, type Pt } from "../flat/geom";
import { overlaySheet, trace, wobble, type Ctx } from "../flat/ink";
import type { Groups, Job, Kind, Look, Painter } from "../flat/look";
import type { FlatShot, Light } from "../flat/plan";
import type { Shape } from "../flat/shapes";
import { CAST, CAST_BY_ID, EXTRAS } from "./cast";
import { drawSheet, grain, landing, sheetAt, STOCKS, tornPiece, type Stock } from "./paper";
import { printed, RIM, rim } from "./print";

const INK = "#26201c";
const PALETTE: Palette = {
  wall: "#8fb3cc", wall2: "#e3c079", trim: "#efe7d6", floor: "#c08a55", floor2: "#8d9a93", rug: "#c05a3c", wood: "#a86f43", woodD: "#6d452c",
  metal: "#c6c5bd", metalD: "#86888a", dark: "#2f2b2b", white: "#f8f4ea", paper: "#efe6d2",
  accent: "#ee6a2c", accentD: "#b4461f", accent2: "#4c86bd", accent2D: "#2d5684", accent3: "#dda53a", accent3D: "#b27f22",
  glass: "#bcd3da", glow: "#fff0b8", leaf: "#7f9054", leafD: "#53663c", pot: "#b9603c",
  sky: "#6ea6d6", cloud: "#f8f4ea", sun: "#dda53a", hill: "#7f9054", hill2: "#a9ad6c", grass: "#6d8048", road: "#77736f",
  build: "#c98c68", build2: "#8597a6", build3: "#d9bb7a", board: "#f3ecdb", boardEdge: "#6d452c", cash: "#8aa070", gold: "#dda53a",
};
const TONES: Readonly<Record<Light, Tone>> = {
  day: { tint: "#ffffff", k: 0, dim: 1 }, golden: { tint: "#eda24a", k: 0.28, dim: 1 },
  dusk: { tint: "#56609a", k: 0.4, dim: 0.94 }, night: { tint: "#1d2c50", k: 0.6, dim: 0.9 },
};
const FIGURE: FigureLook = { ink: INK, blush: "#df8a6e", nose: "#94593f", mouth: "#9a3a28", head: 1.3, outlineHands: false };

/** Orange over blue paper would only make grey: a low sun has paper of its own. */
const GOLDEN_SKY = "#e8b878";
const dark = (l: Light): boolean => l === "dusk" || l === "night";

/** Black and white, as cheap newsprint has it: never quite black, never quite white. */
const newsGrey = (c: string): string => { const [r, g, b] = rgb(c); return mix("#37322e", "#e6dcc8", (r * 0.3 + g * 0.59 + b * 0.11) / 255); };

function color(s: Shape, kind: Kind, light: Light): string {
  const c = paint(PALETTE, s.c);
  const t = TONES[light];
  if (kind === "mark" || kind === "deco" || s.lit) return c;
  if (kind === "person") return tone(c, t, 0.3);
  if (kind === "extra") return tone(newsGrey(c), t, 0.6);
  if (kind === "near") return mix(tone(c, t), INK, 0.55);
  if (s.c === "sky" && light === "golden") return GOLDEN_SKY;
  return tone(c, t, kind === "prop" ? 0.5 : 1);
}

const WIDE = 90; // things this wide get their own white edge; smaller ones are printed on the piece they belong to
const TORN: ReadonlySet<string> = new Set(["hill", "hill2", "grass"]);
/** Somebody tore this one instead of cutting it: the edge is rough and shows white fibres. */
function torn(ctx: Ctx, s: Shape, c: string, seed: number): void {
  const rough = wobble(wobble(s.p, 9, seed), 4, seed + 5);
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineWidth = 16;
  ctx.strokeStyle = RIM;
  ctx.shadowColor = "rgba(24,16,8,0.4)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = -3;
  trace(ctx, rough);
  ctx.stroke();
  ctx.restore();
  printed(ctx, { ...s, p: rough, line: 0 }, c, { dots: 0.1, edge: 0 });
}

/** Faces and hands stay clean: dots on a cheek read as stubble. */
const SKIN: ReadonlySet<string> = new Set([...CAST.map((x) => x.spec.skin), ...EXTRAS.map((x) => x.skin)]);
const EDGE: Readonly<Record<Kind, number>> = { wall: 0, cloud: 0, set: 1.4, person: 1.8, extra: 1.4, prop: 1.8, mark: 0, deco: 0, near: 0 };
const DOTS: Readonly<Record<Kind, number>> = { wall: 0.05, cloud: 0.1, set: 0.2, person: 0.24, extra: 0.4, prop: 0.24, mark: 0, deco: 0.1, near: 0 };
function shapes(ctx: Ctx, list: readonly Shape[], paintOf: (s: Shape) => string, job: Job): void {
  const { kind } = job;
  const how = { dots: DOTS[kind], edge: EDGE[kind] };
  if (kind === "prop" || kind === "cloud") rim(ctx, list, kind === "cloud" ? 9 : 11, job.seed);
  list.forEach((s, i) => {
    const c = paintOf(s);
    if (kind === "set") {
      if (TORN.has(s.c)) { torn(ctx, s, c, job.seed + i); return; }
      const b = bounds(s.p);
      if (Math.min(b.x1 - b.x0, b.y1 - b.y0) > WIDE && (s.line ?? 1) > 0) rim(ctx, [s], 7, job.seed + i, { shadow: 0.8 });
    }
    printed(ctx, s, c, SKIN.has(s.c) ? { ...how, dots: 0 } : how);
  });
}

const HOLD = 2; // a hand moves the pieces every fourth frame; `two` counts every second
const sway = (two: number, k: number, far: number): number => far * Math.sin(Math.floor(two / HOLD) * 0.31 + k * 1.7);
const RAD = Math.PI / 180;

/** One person is one piece of paper, never quite still under the fingers. */
function figure(ctx: Ctx, g: Groups, draw: Painter, job: Job): void {
  ctx.rotate(sway(job.two, job.x, 0.6) * RAD);
  rim(ctx, [...g.behind, ...g.body, ...g.head, ...g.front], job.kind === "extra" ? 9 : 13, 40 + Math.round(job.x));
  draw(g.behind, 300);
  draw(g.body, 340);
  draw(g.head, 400);
  draw(g.front, 500);
}

const other = (seed: number, not: number): Stock => STOCKS[(not + 1 + (seed % (STOCKS.length - 1))) % STOCKS.length]!;
/** The wall is a sheet of coloured paper with torn scraps glued on it. */
function backdrop(ctx: Ctx, shot: FlatShot): void {
  const seed = shot.set.id.charCodeAt(0) + shot.set.id.length;
  const scrap = (kind: Stock, x: number, y: number, w: number, h: number, tilt: number, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(tilt * RAD);
    ctx.scale(0.72, 0.72);
    tornPiece(ctx, kind, w, h, seed + w, {});
    ctx.restore();
  };
  if (shot.set.outdoor) return;
  const late = dark(shot.light);
  scrap(late ? "news" : "cream", -240, 250, 2200, 520, -4, 0.92);
  scrap(other(seed, 0), -240, 830, 2200, 300, 3, late ? 0.55 : 0.9);
}

const BIRDS = [[0, 0, 1], [120, 74, 0.8], [-140, 96, 0.72], [250, 150, 0.6]] as const;
/** Paper birds over the open places: two drawings, turn by turn. */
function live(ctx: Ctx, shot: FlatShot, _wall: string, t: number): void {
  if (!shot.set.outdoor) return;
  const step = Math.floor(t * 10) / 10;
  BIRDS.forEach(([dx, dy, k], i) => {
    const x = ((step * 62 + dx + 300 + shot.seed % 500) % 1500) - 200;
    const y = 300 + dy + 14 * Math.sin(step * 2.1 + i * 2);
    const up = (Math.floor(step * 5) + i) % 2 ? -26 : 14;
    const wing: Pt[] = [[-62, up - 6], [-20, -6], [0, 4], [20, -6], [62, up - 6], [18, 10], [0, 18], [-18, 10]];
    const p = wing.map(([a, b]) => [x + a * k, y + b * k] as const);
    rim(ctx, [{ p, c: "dark" }], 5 * k, i);
    trace(ctx, p);
    ctx.fillStyle = INK;
    ctx.fill();
  });
}

const LAND = { from: 380, tilt: 5, after: 0.42, takes: 0.62 } as const;
const STRIP = { top: 78, bottom: 1655 } as const;
/** Taller than the gap it fills, so the pulled-in opening never shows the floor under it. */
const STRIP_H = FRAME.h - STRIP.bottom + 320;
let strips: OffscreenCanvas | null = null;
/** Newsprint torn across the top and the bottom of the frame, where a phone lays its own words. */
function newsStrips(): OffscreenCanvas {
  if (strips) return strips;
  const h = STRIP_H;
  const c = new OffscreenCanvas(FRAME.w + 160, h * 2 + 120);
  const g = c.getContext("2d")!;
  g.save(); g.translate(0, 90); tornPiece(g, "news", c.width, h - 90, 21, { bottom: false }); g.restore();
  g.save(); g.translate(0, h + 10); tornPiece(g, "news", c.width, h - 90, 34, { top: false }); g.restore();
  return (strips = c);
}
const OPENING_S = 0.8;

export const CUTOUT_LOOK: Look<FigureSpec> = {
  cast: CAST_BY_ID, extras: EXTRAS, color, shapes, figure, backdrop, live,
  parts: (spec, st) => figureParts(spec, FIGURE, st),
  hold: 3,
  shadow: "rgba(24,16,8,0.28)",
  glow: null, // round light has no edge to cut along: lamps are simply printed bright
  torn: 26,
  sign: { font: (px) => `700 ${px * 0.94}px "${MONO}"`, ink: (l) => (dark(l) ? "#fbf3df" : INK) },
  /** a new place's furniture is thrown on the page from below, unless something already lies on it */
  stir(ctx, layer, shot, s) {
    if (layer !== "mid" || shot.enter !== "trans" || shot.props.length) return;
    const k = 1 - landing((s - (shot.trans?.kind === "signature" ? LAND.after : 0)) / LAND.takes);
    ctx.translate(FRAME.w / 2, shot.set.floorY + LAND.from * k);
    ctx.rotate(LAND.tilt * k * RAD);
    ctx.translate(-FRAME.w / 2, -shot.set.floorY);
  },
  /** the film opens by tearing the newsprint apart; after that the strips only breathe */
  over(ctx, shot, f, s) {
    const open = shot.enter === "first" ? (1 - clamp(s / OPENING_S)) ** 3 : 0;
    const img = newsStrips();
    const h = STRIP_H;
    const two = Math.floor(f / 2);
    ctx.save();
    ctx.rotate(sway(two, 2, 0.12) * RAD);
    ctx.drawImage(img, 0, 0, img.width, h, -80, STRIP.bottom - 90 - 190 * open, img.width, h);
    ctx.drawImage(img, 0, h + 10, img.width, h, -80, STRIP.top - (h - 90) + 130 * open + sway(two, 5, 1.5), img.width, h);
    ctx.restore();
  },
  /** a torn sheet is pulled across, and the place changes under it */
  signature(ctx, from, to, u, _n, tr) {
    const { y, pic } = sheetAt(u, tr.dir);
    ctx.drawImage(pic === "from" ? from : to, 0, 0);
    const speed = Math.sin(Math.PI * u) * Math.min(1, 14 / tr.frames);
    ctx.save();
    if (speed > 0.1) ctx.filter = `blur(${(9 * speed).toFixed(1)}px)`;
    drawSheet(ctx, STOCKS[tr.seed % STOCKS.length]!, y, tr.dir * 2 * RAD);
    ctx.restore();
  },
  finish: (ctx) => overlaySheet(ctx, grain(), 0.3, FRAME.w, FRAME.h),
};
