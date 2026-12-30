// Folk art's paint: strong gouache on a dark ground, embroidered clothes, flowers that grow in from the corners, and a
// place that opens out of a blossom.
import { FRAME } from "../flat/camera";
import { mix, paint, rgba, scale, tone, type Palette, type Tone } from "../flat/color";
import { figureParts, type FigureLook, type FigureSpec } from "../flat/figure";
import { ITALIC } from "../flat/fonts";
import { bounds, hash, TAU, type Bounds } from "../flat/geom";
import { trace, type Ctx } from "../flat/ink";
import type { Groups, Job, Kind, Look, Painter } from "../flat/look";
import type { FlatShot, Light } from "../flat/plan";
import type { Shape } from "../flat/shapes";
import { PAINT, petal, PROFILE, type Tint } from "./brush";
import { CAST, CAST_BY_ID, CREAM, EXTRAS, GREEN, MARI, NAVY, PINK, PLUM, RED, TURQ } from "./cast";
import { fern, flower, GROWN, leaf, type FlowerName } from "./flora";
import { gouache } from "./gouache";

export const INK = "#22081a";

const PALETTE: Palette = {
  wall: "#8f1730", wall2: "#125554", trim: "#dba440", floor: "#5a1230", floor2: "#4a1c2c", rug: "#c8452a", wood: "#a5552c", woodD: "#6d2c22",
  metal: "#c9b88c", metalD: "#8d7a62", dark: "#2c0f22", white: "#fff3d8", paper: "#fcecca",
  accent: "#e5391c", accentD: "#a81c28", accent2: "#1fa79e", accent2D: "#12706e", accent3: "#17575c", accent3D: "#0f3d46",
  glass: "#2f7f8c", glow: "#ffd477", leaf: "#4ba23c", leafD: "#1d6a3c", pot: "#c8452a",
  sky: "#125a66", cloud: "#d9e2c4", sun: "#f8a41c", hill: "#1d6a3c", hill2: "#2c8557", grass: "#17553a", road: "#6b2436",
  build: "#b8402c", build2: "#1a6a70", build3: "#d58a2a", board: "#3a0a1e", boardEdge: "#dba440", cash: "#6fae5a", gold: "#f0b440",
};
const TONES: Readonly<Record<Light, Tone>> = {
  day: { tint: "#ffffff", k: 0, dim: 1 }, golden: { tint: "#e8761c", k: 0.3, dim: 1 },
  dusk: { tint: "#4c1a5c", k: 0.42, dim: 0.96 }, night: { tint: "#0d1236", k: 0.55, dim: 0.9 },
};
const SKIES: Readonly<Record<Light, readonly [string, string]>> = { day: ["#0f4a5a", "#2f9a94"], golden: ["#a82a22", "#f3a02c"], dusk: ["#35124a", "#c23a52"], night: ["#0c0a20", "#1d3a66"] };
const FIGURE: FigureLook = { ink: INK, blush: "#e8604a", nose: "#b9603e", mouth: "#9c1a2a", head: 1.26, outlineHands: false };

function color(s: Shape, kind: Kind, light: Light): string {
  const c = paint(PALETTE, s.c);
  const t = TONES[light];
  if (kind === "mark" || kind === "deco") return mix(c, CREAM, 0.3);
  if (s.lit) return c;
  if (kind === "person") return tone(c, t, 0.22);
  if (kind === "extra") return mix(tone(c, t, 0.6), INK, 0.3);
  if (kind === "near") return mix(tone(c, t), INK, 0.6);
  if (s.c === "sky") return SKIES[light][0];
  if (s.c === "cloud") return mix(c, SKIES[light][1], 0.35);
  return tone(c, t, kind === "prop" ? 0.4 : 1);
}

type Stitch = "sprigs" | "hem" | "rows";
/** Which embroidery a cloth has, by its colour. */
const STITCHES: Readonly<Record<string, Stitch>> = { [PINK]: "sprigs", [PLUM]: "sprigs", [RED]: "sprigs", [CREAM]: "hem", [TURQ]: "rows", [GREEN]: "rows", [NAVY]: "hem", [MARI]: "hem" };

/** A tiny flower of six dots: cheap enough to scatter over cloth in every frame. */
function sprig(ctx: Ctx, x: number, y: number, r: number, c: string, heart: string): void {
  ctx.fillStyle = c;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) { const [px, py] = [x + Math.cos((i / 5) * TAU) * r, y + Math.sin((i / 5) * TAU) * r]; ctx.moveTo(px + r * 0.62, py); ctx.arc(px, py, r * 0.62, 0, TAU); }
  ctx.fill();
  ctx.fillStyle = heart;
  ctx.beginPath(); ctx.arc(x, y, r * 0.6, 0, TAU); ctx.fill();
}
function embroider(ctx: Ctx, b: Bounds, kind: Stitch, c: string): void {
  const pale = c === CREAM;
  const [one, two] = pale ? [PAINT.red, PAINT.leafD] : [PAINT.cream, PAINT.mari];
  if (kind === "sprigs") {
    const step = 38;
    for (let y = b.y0 + 18, r = 0; y < b.y1; y += step * 0.8, r++) for (let x = b.x0 + (r % 2 ? step / 2 : 6); x < b.x1; x += step) sprig(ctx, x, y, 5.4, one, two);
    return;
  }
  const rows = kind === "hem" ? [b.y1 - 20] : [b.y0 + 28, (b.y0 + b.y1) / 2 + 6, b.y1 - 20];
  for (const y of rows) {
    ctx.fillStyle = rgba(two, 0.9);
    ctx.fillRect(b.x0, y - 14, b.x1 - b.x0, 2.6);
    ctx.fillRect(b.x0, y + 12, b.x1 - b.x0, 2.6);
    for (let x = b.x0 + 8, i = 0; x < b.x1; x += 24, i++) sprig(ctx, x, y, 4.6, i % 2 ? one : two, i % 2 ? two : one);
  }
}

const SKIN: ReadonlySet<string> = new Set([...CAST, ...EXTRAS.map((spec) => ({ spec }))].map((x) => x.spec.skin));
/** Bristle streaks down a painted area, and a lighter top where the brush was full. */
function brushed(ctx: Ctx, b: Bounds, c: string, seed: number): void {
  const [w, h] = [b.x1 - b.x0, b.y1 - b.y0];
  const g = ctx.createLinearGradient(b.x0, b.y0, b.x0 + w * 0.25, b.y1);
  g.addColorStop(0, rgba(mix(c, "#ffe2b0", 0.4), 0.42)); g.addColorStop(0.45, rgba(c, 0)); g.addColorStop(1, rgba(scale(c, 0.45), 0.55));
  ctx.fillStyle = g;
  ctx.fillRect(b.x0, b.y0, w, h);
  const along = h > w * 0.7;
  const n = Math.min(26, Math.round((along ? w : h) / 11));
  for (let i = 0; i < n; i++) {
    const at = (i + hash(seed, i)) / n;
    const [u0, u1] = [hash(seed, i, 2) * 0.4, 0.6 + hash(seed, i, 3) * 0.4];
    ctx.strokeStyle = rgba(i % 3 ? mix(c, "#fff0cc", 0.45) : scale(c, 0.55), 0.2);
    ctx.lineWidth = 1.5 + hash(seed, i, 4) * 4;
    ctx.beginPath();
    if (along) { ctx.moveTo(b.x0 + at * w, b.y0 + u0 * h); ctx.lineTo(b.x0 + at * w + (hash(i, seed) - 0.5) * 10, b.y0 + u1 * h); }
    else { ctx.moveTo(b.x0 + u0 * w, b.y0 + at * h); ctx.lineTo(b.x0 + u1 * w, b.y0 + at * h + (hash(i, seed) - 0.5) * 8); }
    ctx.stroke();
  }
}

/** Painted furniture: a row of comma strokes along the top of anything wide and wooden. */
const PAINTED: ReadonlySet<string> = new Set(["wood", "woodD", "accent2", "accent2D", "build", "build2", "build3", "pot"]);
function frieze(ctx: Ctx, b: Bounds, tint: Tint): void {
  const y = b.y0 + 30;
  for (let x = b.x0 + 28, i = 0; x < b.x1 - 20; x += 46, i++) {
    for (const q of [-1, 1] as const) petal(ctx, { x, y: y + 8, a: -Math.PI / 2 + q * 0.75, len: 24, wid: 9, bend: q * 0.5, c1: i % 2 ? "mari" : "cream", profile: PROFILE.comma }, tint);
    petal(ctx, { x, y: y + 10, a: -Math.PI / 2, len: 26, wid: 10, c1: i % 2 ? "cream" : "turq", profile: PROFILE.point }, tint);
  }
}

/** Lamplight on the wall, once it is dark. */
function halo(ctx: Ctx, b: Bounds, light: Light): void {
  if (light !== "dusk" && light !== "night") return;
  const [x, y, r] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 80 + Math.min(260, Math.max(b.x1 - b.x0, b.y1 - b.y0)) * 1.4];
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, "rgba(255,190,80,0.5)"); g.addColorStop(0.45, "rgba(255,170,70,0.16)"); g.addColorStop(1, "rgba(255,160,60,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

const RIMS: Readonly<Record<Kind, number>> = { wall: 0, cloud: 2, set: 2.6, person: 2.8, extra: 2, prop: 3, mark: 0, deco: 0, near: 0 };
function shapes(ctx: Ctx, list: readonly Shape[], paintOf: (s: Shape) => string, job: Job): void {
  list.forEach((s, i) => {
    const b = bounds(s.p);
    const size = Math.min(b.x1 - b.x0, b.y1 - b.y0);
    const c = paintOf(s);
    if (s.lit && job.kind === "set") halo(ctx, b, job.light);
    trace(ctx, s.p);
    ctx.fillStyle = c;
    ctx.fill();
    const stitch = job.kind === "person" && size > 58 ? STITCHES[s.c] : undefined;
    if (size > 24 && job.kind !== "mark" && job.kind !== "deco" && !s.lit) {
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = SKIN.has(s.c) ? 0.3 : 1; // faces stay clean and warm
      brushed(ctx, b, c, job.seed + i);
      ctx.globalAlpha = 1;
      if (stitch) embroider(ctx, b, stitch, s.c);
      if (job.kind === "set" && PAINTED.has(s.c) && b.x1 - b.x0 > 150 && b.y1 - b.y0 > 66) frieze(ctx, b, (q) => mix(q, c, 0.3));
      ctx.restore();
    }
    const w = (s.line ?? 1) * RIMS[job.kind];
    if (w > 0) { trace(ctx, s.p); ctx.lineJoin = "round"; ctx.lineWidth = w; ctx.strokeStyle = rgba(scale(c, 0.36), 0.85); ctx.stroke(); }
  });
}

/** One quiet dark edge round a person, so they never get lost among the flowers. */
function figure(ctx: Ctx, g: Groups, draw: Painter, job: Job): void {
  ctx.save();
  ctx.strokeStyle = rgba(INK, job.kind === "extra" ? 0.5 : 0.95);
  ctx.lineWidth = 12;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const s of [...g.behind, ...g.body, ...g.head, ...g.front]) { s.p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
  ctx.stroke();
  ctx.restore();
  draw(g.behind, 300);
  draw(g.body, 340);
  draw(g.head, 400);
  draw(g.front, 500);
}

/** Ornament sunk into the wall in the wall's own colours, the same on both sides; outdoors a sky that glows low down. */
function backdrop(ctx: Ctx, shot: FlatShot, wall: string): void {
  const seed = shot.set.id.length;
  if (shot.set.outdoor) {
    const g = ctx.createLinearGradient(0, -100, 0, shot.set.floorY);
    g.addColorStop(0, SKIES[shot.light][0]); g.addColorStop(1, SKIES[shot.light][1]);
    ctx.fillStyle = g;
    ctx.fillRect(-360, -360, 1800, shot.set.floorY + 360);
  }
  const sunk: Tint = (c) => mix(c, shot.set.outdoor ? SKIES[shot.light][0] : wall, 0.72);
  const names: readonly FlowerName[] = ["daisy", "corn", "sun", "small", "rose"];
  const half = (): void => {
    for (let i = 0; i < 5; i++) {
      const [x, y] = [130 + 210 * (i % 2), 40 + i * 215];
      if (shot.set.outdoor && y > 620) continue;
      fern(ctx, x + 20, y + 40, 0.6 + (i % 2) * 0.9, 190, GROWN, sunk);
      leaf(ctx, x - 20, y + 30, 2.3, 130, 0.5, GROWN, sunk);
      leaf(ctx, x + 10, y - 40, -0.9, 130, -0.5, GROWN, sunk);
      flower(ctx, names[(i + seed) % names.length]!, x, y, 74 + 22 * (i % 2), GROWN, sunk);
    }
  };
  half();
  ctx.save();
  ctx.translate(FRAME.w, 0);
  ctx.scale(-1, 1);
  half();
  ctx.restore();
}

/** A corner of the frame, from the corner inwards. */
function garland(ctx: Ctx, g: number, low: boolean): void {
  fern(ctx, 150, 34, 0.06, 230, g - 0.12);
  fern(ctx, 34, 170, Math.PI / 2 - 0.06, 230, g - 0.12);
  leaf(ctx, 120, 90, 0.42, 190, -0.5, g - 0.06);
  leaf(ctx, 90, 120, 1.15, 190, 0.5, g - 0.06);
  leaf(ctx, 60, 60, 0.79, 210, 0.2, g);
  flower(ctx, low ? "corn" : "small", 214, 40, 46, g - 0.2);
  flower(ctx, low ? "small" : "corn", 40, 220, 50, g - 0.24);
  flower(ctx, low ? "sun" : "rose", 58, 58, 118, g);
}
const SPRITE = 480;
const grown = new Map<boolean, OffscreenCanvas>();
function grownGarland(low: boolean): OffscreenCanvas {
  const have = grown.get(low);
  if (have) return have;
  const c = new OffscreenCanvas(SPRITE + 100, SPRITE + 100);
  const g = c.getContext("2d")!;
  g.translate(100, 100);
  garland(g, GROWN + 1, low);
  grown.set(low, c);
  return c;
}

/** Where the new place opens from: a little above the middle, where faces are. */
const HEART = { x: FRAME.w / 2, y: 860 };
const PETALS = 14;

export const FOLK_ART_LOOK: Look<FigureSpec> = {
  cast: CAST_BY_ID, extras: EXTRAS, color, shapes, figure, backdrop,
  parts: (spec, st) => figureParts(spec, FIGURE, st),
  hold: 2,
  shadow: "rgba(20,4,16,0.4)",
  glow: null, // its lamps paint their own light
  torn: 12,
  sign: { font: (px) => `italic 900 ${px}px "${ITALIC}"`, ink: () => PAINT.cream, under: () => PAINT.crim },
  /** Flowers in the four corners: they grow when a new place arrives, then stand and sway. */
  over(ctx, shot, f, s) {
    const g = shot.enter === "trans" ? s + 0.12 : GROWN + 1;
    for (const [i, [sx, sy]] of ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).entries()) {
      ctx.save();
      ctx.translate(sx > 0 ? 0 : FRAME.w, sy > 0 ? 0 : FRAME.h);
      ctx.scale(sx * 0.92, sy * 0.92);
      ctx.rotate(0.022 * Math.sin(f / 19 + i * 1.9));
      if (g < GROWN) garland(ctx, g - (i % 2) * 0.05, sy < 0);
      else ctx.drawImage(grownGarland(sy < 0), -100, -100);
      ctx.restore();
    }
  },
  /** The new place opens out of a blossom. */
  signature(ctx, from, to, u, _n, tr) {
    const r = 60 + 1420 * u * u;
    const turn = tr.dir * (0.5 - u * 0.5);
    ctx.drawImage(from, 0, 0);
    for (const [ring, c1, c2] of [[0, "crim", "red"], [1, "mari", "cream"]] as const) for (let i = 0; i < PETALS; i++) {
      const a = turn + ((i + ring / 2) / PETALS) * TAU;
      const q = r * (0.7 - ring * 0.08);
      petal(ctx, { x: HEART.x + Math.cos(a) * q, y: HEART.y + Math.sin(a) * q, a, len: r * (0.72 - ring * 0.18), wid: r * 0.4, c1, c2, vein: "wine", profile: PROFILE.fat, seed: i + 1 });
    }
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const a = (i / 140) * TAU;
      const q = r * (0.84 + 0.1 * Math.abs(Math.cos(((a - turn) * PETALS) / 2)));
      ctx.lineTo(HEART.x + Math.cos(a) * q, HEART.y + Math.sin(a) * q);
    }
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(to, 0, 0);
    ctx.restore();
  },
  finish: gouache,
};
