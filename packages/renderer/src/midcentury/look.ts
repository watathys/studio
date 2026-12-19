// Mid-century's paint: the colour slips against the line on twos, like a hand-registered cel.
import { FRAME } from "../flat/camera";
import { mix, paint, tone } from "../flat/color";
import { figureParts, type FigureSpec } from "../flat/figure";
import { BLOCK } from "../flat/fonts";
import { hash, spline, type Pt } from "../flat/geom";
import { cel, paperFinish, starburst, trace, type Ctx } from "../flat/ink";
import type { Job, Kind, Look } from "../flat/look";
import type { FlatShot, Light } from "../flat/plan";
import type { Shape } from "../flat/shapes";
import { CAST_BY_ID, EXTRAS } from "./cast";
import { INK, LOOK, PALETTE, TONES } from "./palette";

const LINE = 4.4;
const OFFSET: Pt = [6, 4]; // how far colour prints off its line
const dark = (l: Light): boolean => l === "dusk" || l === "night";

function color(s: Shape, kind: Kind, light: Light): string {
  const c = paint(PALETTE, s.c);
  const t = TONES[light];
  switch (kind) {
    case "mark": case "deco": return c;
    case "extra": return mix(tone(c, t, 0.8), tone(PALETTE.wall, t), 0.42);
    case "person": return tone(c, t, 0.52);
    case "prop": return s.lit ? c : tone(c, t, 0.7);
    default: {
      if (s.lit) return c;
      // a low sun colours the sky itself, not only what it lights
      const lit = tone(c, t, light === "golden" && (s.c === "sky" || s.c === "cloud") ? 2.1 : 1);
      return kind === "near" ? mix(lit, INK, 0.5) : lit;
    }
  }
}

function shapes(ctx: Ctx, list: readonly Shape[], paintOf: (s: Shape) => string, job: Job): void {
  const slip: Pt = [5 + (hash(job.two, job.x, 1) - 0.5) * 2.4, 3.4 + (hash(job.two, job.x, 2) - 0.5) * 2.4];
  const how = ({
    wall: { line: LINE, off: [0, 0], grain: 0.3 }, cloud: { line: LINE, off: OFFSET, grain: 0.35 }, set: { line: LINE, off: OFFSET, grain: 0.35 },
    person: { line: LINE, off: slip, grain: 0.28 }, extra: { line: LINE * 0.55, off: slip, grain: 0.28 }, prop: { line: LINE, off: OFFSET, grain: 0.35 },
    mark: { line: 3.4, off: [0, 0], grain: 0 }, deco: { line: 7, off: [0, 0], grain: 0.3 }, near: { line: 0, off: [0, 0], grain: 0 },
  } as const)[job.kind];
  list.forEach((s, i) => cel(ctx, s.p, { fill: paintOf(s), line: (s.line ?? 1) * how.line, ink: INK, off: how.off, seed: job.seed + i, grain: how.grain }));
}

/** Print ornaments on the wall or in the sky: one big soft shape. */
function backdrop(ctx: Ctx, shot: FlatShot, wall: string): void {
  const b = shot.set.board;
  trace(ctx, shot.set.id === "idea_wall" && b ? starburst(b.x + b.w / 2, b.y + b.h / 2, 1200, 18, 0.05)
    : spline([[-160, 420], [180, 190], [640, 330], [1010, 170], [1250, 560], [900, 900], [380, 760], [40, 960]], true, 10));
  ctx.fillStyle = mix(wall, "#fffaf0", shot.light === "night" ? 0.07 : 0.2);
  ctx.fill();
}

/** Sparkles that twinkle in and out. */
function live(ctx: Ctx, shot: FlatShot, wall: string, t: number): void {
  const r = (n: number) => hash(shot.set.id.length, n, shot.set.id.charCodeAt(0));
  ctx.fillStyle = dark(shot.light) ? "#fdebb0" : mix(wall, INK, 0.5);
  for (let i = 0; i < 8; i++) {
    const q = (14 + r(i + 40) * 28) * Math.max(0, Math.sin(t * (2 + r(i + 60) * 2) + i * 1.9));
    if (q < 2) continue;
    trace(ctx, starburst(30 + r(i) * 1020, 100 + r(i + 20) * 420, q, 4, 0.14, t * 0.5 * (i % 2 ? 1 : -1)));
    ctx.fill();
  }
}

export const MID_CENTURY_LOOK: Look<FigureSpec> = {
  cast: CAST_BY_ID, extras: EXTRAS, color, shapes, backdrop, live,
  parts: (spec, st) => figureParts(spec, LOOK, st),
  hold: 1,
  shadow: "rgba(43,36,32,0.2)",
  glow: PALETTE.glow,
  // after dark the words are what is lit
  sign: { font: (px) => `900 ${px}px ${BLOCK}`, ink: (l) => (dark(l) ? "#ffe9a8" : PALETTE.accentD), under: (l) => (dark(l) ? PALETTE.accentD : PALETTE.accent3) },
  /** the next place bursts through in coral and mustard */
  signature(ctx, from, to, u, n) {
    ctx.drawImage(from, 0, 0);
    const r = 60 + 2300 * Math.pow(u, 1.7);
    for (const [k, c] of [[1.16, PALETTE.accent], [1.07, PALETTE.accent3], [1, null]] as const) {
      ctx.save();
      trace(ctx, starburst(FRAME.w / 2, FRAME.h * 0.46, r * k, 12, 0.72, n * 0.05));
      if (c) { ctx.fillStyle = c; ctx.fill(); } else { ctx.clip(); ctx.drawImage(to, 0, 0); }
      ctx.restore();
    }
  },
  finish: (ctx) => paperFinish(ctx, FRAME.w, FRAME.h),
};
