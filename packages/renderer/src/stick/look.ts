// Stick figure's paint: a pen on paper. White shapes, one wandering black line, hatching for shade, red for what matters.
// After dark the page turns dark and the pen turns white.
import { FRAME } from "../flat/camera";
import { mix } from "../flat/color";
import type { FigureLook, FigureSpec } from "../flat/figure";
import { ROUND } from "../flat/fonts";
import { bounds, hash, type Pt } from "../flat/geom";
import { inkLine, noiseSheet, overlaySheet, trace, type Ctx } from "../flat/ink";
import type { Job, Kind, Look } from "../flat/look";
import type { Light } from "../flat/plan";
import type { Role, Shape } from "../flat/shapes";
import { CAST_BY_ID, EXTRAS, RED } from "./cast";
import { stickParts } from "./figure";

interface Page { paper: string; ink: string; fill: string; red: string; blush: string; /** people: their white, and the ink of hair and faces */ skin: string; face: string }
const PAGES: Readonly<Record<Light, Page>> = {
  day: { paper: "#f8f2e4", ink: "#211d1b", fill: "#fffdf7", red: RED, blush: "#f8c3b4", skin: "#fffdf7", face: "#211d1b" },
  golden: { paper: "#fde9bd", ink: "#2a1f18", fill: "#fffaeb", red: RED, blush: "#f8c3a0", skin: "#fffaeb", face: "#2a1f18" },
  dusk: { paper: "#3d3f63", ink: "#fbf4e4", fill: "#50527a", red: "#ff6b4f", blush: "#f8b9a8", skin: "#fbf4e4", face: "#25273f" },
  night: { paper: "#1d2138", ink: "#fbf4e4", fill: "#2d3252", red: "#ff6b4f", blush: "#f8b9a8", skin: "#f4edde", face: "#12152a" },
};
const REDS = new Set<Role>(["accent", "accentD", "gold", "sun"]);
const SOLID = new Set<Role>(["dark"]);
const FLOORS = new Set<Role>(["floor", "floor2", "road", "grass", "accent3D"]);
/** What is shaded with strokes of the pen, and how close together. */
const HATCH: Partial<Record<Role, number>> = { wood: 26, woodD: 15, metalD: 18, accent2D: 16, boardEdge: 14, build2: 30, leafD: 17, hill: 30, pot: 18, road: 44, accentD: 16 };

function color(s: Shape, kind: Kind, light: Light): string {
  const p = PAGES[light];
  if (s.c.startsWith("#")) return s.c === RED ? p.red : s.c === "#ffffff" ? p.fill : s.c;
  const role = s.c as Role;
  if (kind === "person" || kind === "extra") {
    if (role === "white") return p.skin;
    if (role === "dark") return p.face;
  }
  if (SOLID.has(role)) return p.ink;
  if (kind === "near") return mix(p.ink, p.paper, 0.1);
  if (REDS.has(role)) return p.red;
  if (kind === "wall") return FLOORS.has(role) ? mix(p.paper, p.ink, 0.07) : p.paper;
  if (role === "glow") return light === "day" || light === "golden" ? "#ffe9a3" : "#ffe08a";
  if (role === "accent3") return kind === "mark" ? p.red : p.paper;
  return p.fill;
}

/** Shade drawn with the pen. */
function hatch(ctx: Ctx, pts: readonly Pt[], gap: number, ink: string, seed: number): void {
  const b = bounds(pts);
  const h = b.y1 - b.y0;
  ctx.save();
  trace(ctx, pts);
  ctx.clip();
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let x = b.x0 - h * 0.6, i = 0; x < b.x1; x += gap, i++) {
    const r = (n: number) => (hash(seed, i, n) - 0.5) * gap * 0.5;
    ctx.moveTo(x + r(1), b.y1 + 4);
    ctx.quadraticCurveTo(x + h * 0.3 + r(2), b.y0 + h / 2 + r(3), x + h * 0.6 + r(4), b.y0 - 4);
  }
  ctx.stroke();
  ctx.restore();
}

const LINES: Readonly<Record<Kind, number>> = { wall: 0, cloud: 4.5, set: 4.5, person: 6, extra: 3.4, prop: 6, mark: 4, deco: 9, near: 0 };
function shapes(ctx: Ctx, list: readonly Shape[], paintOf: (s: Shape) => string, job: Job): void {
  const { ink, paper } = PAGES[job.light];
  const boil = job.kind === "person" || job.kind === "extra" || job.kind === "prop" ? (Math.floor(job.two / 2) % 3) * 31 : 0; // three drawings, round and round
  list.forEach((s, i) => {
    trace(ctx, s.p);
    ctx.fillStyle = paintOf(s);
    ctx.fill();
    const gap = !s.c.startsWith("#") && (job.kind === "set" || job.kind === "prop") ? HATCH[s.c as Role] : undefined;
    if (gap) hatch(ctx, s.p, gap, ink, job.seed + i);
    const plain = job.kind === "set" || job.kind === "cloud";
    const w = (s.line === 0 && plain && !s.lit ? 0.6 : s.line ?? 1) * LINES[job.kind];
    if (w > 0 && s.p.length > 2) inkLine(ctx, s.p, w, job.kind === "extra" ? mix(ink, paper, 0.45) : ink, job.seed + i + boil, 0);
  });
}

const lookFor = (light: Light): FigureLook => { const p = PAGES[light]; return { ink: p.face as `#${string}`, blush: p.blush as `#${string}`, nose: p.face as `#${string}`, mouth: p.red as `#${string}`, head: 1.2, outlineHands: false }; };
const LOOKS = Object.fromEntries((Object.keys(PAGES) as Light[]).map((l) => [l, lookFor(l)])) as Record<Light, FigureLook>;

/** The edge of a scribble that has got as far as `x`. */
const scribbled = (x: number, seed: number, top: number, bottom: number): Pt[] => {
  const edge: Pt[] = [];
  for (let y = top, i = 0; y <= bottom; y += 60, i++) edge.push([x + (i % 2 ? 90 : -90) + (hash(i, seed) - 0.5) * 90, y]);
  return [[-900, top], ...edge, [-900, bottom]];
};

let speck: OffscreenCanvas | null = null;

export const STICK_LOOK: Look<FigureSpec> = {
  cast: CAST_BY_ID, extras: EXTRAS, color, shapes,
  parts: (spec, st, light) => stickParts(spec, LOOKS[light], st, PAGES[light].ink as `#${string}`),
  hold: 2, // drawn on twos, like a flip book
  shadow: "rgba(0,0,0,0.16)",
  glow: null,
  sign: { font: (px) => `600 ${px}px "${ROUND}"`, ink: (l) => PAGES[l].red },
  backdrop(ctx, shot) { // the line where the wall meets the floor, and a little shade along it
    const { ink } = PAGES[shot.light];
    ctx.fillStyle = ink;
    const y = shot.set.floorY;
    inkLine(ctx, [[-360, y], [300, y - 3], [900, y + 3], [1440, y], [900, y + 5], [300, y - 1]], 4, ink, 3, 0);
  },
  /** doodles that twitch: little crosses, rings and curls on the wall */
  live(ctx, shot, _wall, t) {
    const { ink, red } = PAGES[shot.light];
    const step = Math.floor(t * 7);
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const r = (n: number) => hash(i, n, shot.set.id.charCodeAt(0));
      const [x, y, q] = [60 + r(1) * 960, 130 + r(2) * 330, 13 + r(3) * 12];
      const grown = Math.min(1, Math.max(0, ((t * 0.5 + r(4)) % 1) * 4));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(r(5) * 3 + (hash(step, i) - 0.5) * 0.3);
      ctx.strokeStyle = i % 3 ? ink : red;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      if (i % 3 === 0) { ctx.moveTo(-q * grown, 0); ctx.lineTo(q * grown, 0); ctx.moveTo(0, -q * grown); ctx.lineTo(0, q * grown); }
      else if (i % 3 === 1) ctx.arc(0, 0, q * 0.8, 0, Math.PI * 2 * grown);
      else { ctx.moveTo(-q * 1.6, 0); for (let k = 0; k <= 8 * grown; k++) ctx.lineTo(-q * 1.6 + k * q * 0.4, k % 2 ? -q * 0.5 : q * 0.5); }
      ctx.stroke();
      ctx.restore();
    }
  },
  /** the furniture is scribbled in, left to right, as you arrive */
  stir(ctx, layer, shot, s) {
    const u = layer === "mid" ? s / 0.42 : s / 0.3;
    if (u >= 1 || shot.enter === "match") return;
    trace(ctx, scribbled(-200 + u * 1700, shot.seed, -420, 2340));
    ctx.clip();
  },
  /** the old page is scribbled out with a fat pen */
  signature(ctx, from, to, u, _n, tr) {
    ctx.drawImage(u < 0.5 ? from : to, 0, 0);
    const go = u < 0.5 ? u * 2 : 1 - (u - 0.5) * 2;
    ctx.save();
    if (tr.dir < 0) { ctx.translate(FRAME.w, 0); ctx.scale(-1, 1); }
    ctx.strokeStyle = RED;
    ctx.lineWidth = 190;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    const rows = 14;
    const end = u < 0.5 ? [0, go * rows] : [(1 - go) * rows, rows];
    let begun = false;
    for (let k = end[0]!; k <= end[1]!; k += 0.25) {
      const row = Math.floor(k);
      const q = k - row;
      const x = row % 2 ? 1180 - q * 1280 : -100 + q * 1280;
      const y = -60 + (k / rows) * (FRAME.h + 160) + Math.sin(k * 5 + tr.seed) * 16;
      if (begun) ctx.lineTo(x, y); else { ctx.moveTo(x, y); begun = true; }
    }
    ctx.stroke();
    ctx.restore();
  },
  finish: (ctx) => overlaySheet(ctx, (speck ??= noiseSheet(21, 26, 22)), 0.4, FRAME.w, FRAME.h),
};
