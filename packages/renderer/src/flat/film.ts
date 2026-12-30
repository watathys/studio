// Draws a flat film on a 2D canvas, one frame at a time, in whatever paint the look brings. Places are painted once per
// shot and slide as layers; people, signs, clouds and marks are drawn every frame.
import { actAt, extraAt, type Actor } from "./act";
import { BLEED, FRAME, layerCam, LAYERS, signPop, type FlatCam } from "./camera";
import { compose } from "./composite";
import type { Drawer } from "./CanvasFilm";
import { clothed, dressFigure, looksLike } from "./dress";
import { BED } from "./furniture";
import { foregroundOf, foregroundSlide } from "./foreground";
import { marksFor, type Mark } from "./fx";
import { easeInOut, ellipse, limb, TAU } from "./geom";
import { trace, type Ctx } from "./ink";
import type { Groups, Job, Kind, Look } from "./look";
import { flatShotIndexAt, HEAD_AT, PROP_UNIT, type FlatCast, type FlatPlan, type FlatShot } from "./plan";
import type { FlatProp } from "./props";
import { box, type Shape } from "./shapes";
import { asleepShut, LIE, seated } from "./posture";
import { fitText, measurer } from "./text";
import { outgoing, transitionAt } from "./transitions";

const PLATE = { w: FRAME.w + BLEED * 2, h: FRAME.h + BLEED * 2 } as const;
const NEAR_PAD = 300;
const MAX_RES = 1.7; // plates are painted sharper for close shots, up to this

/** `sky` is behind everything that floats in it (the clouds), so they can drift. */
interface Plates { shot: FlatShot; sky: OffscreenCanvas | null; clouds: readonly Shape[]; back: OffscreenCanvas; mid: OffscreenCanvas; /** furniture between us and the people */ front: OffscreenCanvas | null; near: OffscreenCanvas | null; side: 1 | -1; wall: string }

const apply = (ctx: Ctx, c: FlatCam): void => {
  ctx.translate(FRAME.w / 2, FRAME.h / 2);
  ctx.rotate(c.roll);
  ctx.scale(c.zoom, c.zoom);
  ctx.translate(-c.x, -c.y);
};
const frameCanvas = (): OffscreenCanvasRenderingContext2D => new OffscreenCanvas(FRAME.w, FRAME.h).getContext("2d")!;

/** A lively style telling a calmer topic runs its petals, mist and sparkles at this speed. */
const TAMED = 0.5;

export class FilmDrawer<S> implements Drawer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly from = frameCanvas();
  private readonly to = frameCanvas();
  private plates: Plates[] = [];
  private readonly specs = new WeakMap<FlatCast, S>();
  private readonly calm: boolean;
  /** how fast the style's own effects run: petals, mist, sparkles */
  private readonly ease: number;

  constructor(canvas: HTMLCanvasElement, private readonly plan: FlatPlan, private readonly look: Look<S>) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("flat film: no 2D canvas");
    this.ctx = ctx;
    this.calm = plan.pace !== "lively";
    this.ease = plan.tamed ? TAMED : 1;
  }

  frame(f: number): void {
    const i = flatShotIndexAt(this.plan, f);
    const shot = this.plan.shots[i]!;
    const since = f - shot.placed.a;
    const prev = this.plan.shots[i - 1];
    const { ctx, look } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const t = shot.trans && prev ? transitionAt(shot.trans, since) : null;
    if (t && prev && shot.trans) {
      this.picture(this.from, prev, outgoing(shot.trans, shot.placed.a, f));
      this.picture(this.to, shot, f);
      if (shot.trans.kind === "signature") look.signature(ctx, this.from.canvas, this.to.canvas, t.u, since, shot.trans);
      else {
        compose(ctx, t, (which) => (which === "from" ? this.from : this.to).canvas, look.torn);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        t.deco.forEach((d, n) => this.paint(ctx, [{ p: d.p, c: d.c }], this.job(shot, "deco", n + 5, 0)));
      }
    } else this.picture(ctx, shot, f);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    look.finish(ctx, f);
  }

  dispose(): void {
    this.plates = [];
  }

  private job(shot: FlatShot, kind: Kind, seed: number, two: number, x = 0): Job {
    return { kind, light: shot.light, seed, two, x };
  }

  private paint(ctx: Ctx, shapes: readonly Shape[], job: Job): void {
    this.look.shapes(ctx, shapes, (s) => this.look.color(s, job.kind, job.light), job);
  }

  private platesOf(shot: FlatShot): Plates {
    const have = this.plates.find((p) => p.shot === shot);
    if (have) return have;
    const made = this.paintPlates(shot);
    this.plates = [...this.plates.slice(-1), made];
    return made;
  }

  private paintPlates(shot: FlatShot): Plates {
    const { look } = this;
    const { set } = shot;
    const res = Math.min(MAX_RES, Math.max(1, shot.cam((shot.a + shot.b) / 2).zoom));
    const layer = (draw: (ctx: OffscreenCanvasRenderingContext2D) => void): OffscreenCanvas => {
      const canvas = new OffscreenCanvas(Math.ceil(PLATE.w * res), Math.ceil(PLATE.h * res));
      const ctx = canvas.getContext("2d")!;
      ctx.scale(res, res);
      ctx.translate(BLEED, BLEED);
      draw(ctx);
      return canvas;
    };
    const idle = (ctx: Ctx, at: "back" | "mid") => { if (set.board?.layer === at && !shot.sign) this.paint(ctx, set.board.idle ?? [], this.job(shot, "set", 150, 0)); };
    const halos = (ctx: Ctx) => {
      if (!look.glow || (shot.light !== "dusk" && shot.light !== "night")) return;
      ctx.save();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = look.glow;
      for (const l of set.lamps) for (const k of [0.9, 0.6, 0.34]) { trace(ctx, ellipse(l.x, l.y, l.r * k, l.r * k)); ctx.fill(); }
      ctx.restore();
    };
    const clouds = set.back.filter((q) => q.c === "cloud");
    const [first, ...rest] = set.bg;
    const wall = look.color(first ?? { p: [], c: "wall" }, "wall", shot.light);
    const walls = (ctx: Ctx) => {
      if (first) this.paint(ctx, [first], this.job(shot, "wall", 1, 0));
      if (first) look.backdrop?.(ctx, shot, wall);
      this.paint(ctx, rest, this.job(shot, "wall", 1, 0));
    };
    const side = shot.seed % 2 ? 1 : -1;
    const near = foregroundOf(set, side, shot.seed, !!(shot.sign || shot.title));
    return {
      shot, clouds, wall, side,
      near: near.length ? this.nearPlate(near, shot) : null,
      sky: clouds.length ? layer(walls) : null,
      back: layer((ctx) => {
        if (!clouds.length) walls(ctx);
        this.paint(ctx, (set.panes ?? []).map((q) => box(q.x, q.y, q.w, q.h, "sky", { line: 0, dir: 0 })), this.job(shot, "set", 15, 0));
        this.paint(ctx, set.back.filter((q) => q.c !== "cloud"), this.job(shot, "set", 20, 0));
        idle(ctx, "back");
        halos(ctx);
      }),
      front: set.front?.length ? layer((ctx) => this.paint(ctx, set.front!, this.job(shot, "set", 260, 0))) : null,
      mid: layer((ctx) => {
        this.paint(ctx, set.mid, this.job(shot, "set", 200, 0));
        idle(ctx, "mid");
      }),
    };
  }

  /** The things close to the lens, out of focus. */
  private nearPlate(shapes: readonly Shape[], shot: FlatShot): OffscreenCanvas {
    const canvas = new OffscreenCanvas((FRAME.w + NEAR_PAD * 2) / 2, (FRAME.h + NEAR_PAD * 2) / 2);
    const ctx = canvas.getContext("2d")!;
    ctx.filter = "blur(3px)";
    ctx.scale(0.5, 0.5);
    ctx.translate(NEAR_PAD, NEAR_PAD);
    for (const s of shapes) { trace(ctx, s.p); ctx.fillStyle = this.look.color(s, "near", shot.light); ctx.fill(); }
    return canvas;
  }

  private picture(ctx: Ctx, shot: FlatShot, f: number): void {
    const { look } = this;
    const time = f / this.plan.fps;
    const s = time - shot.a;
    const acted = look.hold === 1 ? s : Math.floor((f - shot.placed.a) / look.hold) * look.hold / this.plan.fps; // on twos, or threes
    const cam = shot.cam(time);
    const plates = this.platesOf(shot);
    const { set } = shot;
    const two = Math.floor(f / 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const within = (depth: number, draw: () => void) => { ctx.save(); apply(ctx, layerCam(cam, depth)); draw(); ctx.restore(); };
    const plate = (img: OffscreenCanvas) => ctx.drawImage(img, -BLEED, -BLEED, PLATE.w, PLATE.h);
    const layer = (at: "back" | "mid", img: OffscreenCanvas, after?: () => void) => within(LAYERS[at], () => {
      look.stir?.(ctx, at, shot, shot.enter === "first" ? s + 9 : s * this.ease); // the first frame is the cover: everything stands
      plate(img);
      after?.();
      if (shot.sign && shot.signShown(time) && set.board?.layer === at) this.sign(ctx, shot, shot.enter === "match" || (this.calm && shot.enter === "first") ? 9 : s); // the cover has its words
    });
    if (plates.sky) within(LAYERS.back * 0.7, () => {
      plate(plates.sky!);
      plates.clouds.forEach((c, i) => { ctx.save(); ctx.translate((s + 1) * (34 + i * 16) * plates.side, 0); this.paint(ctx, [c], this.job(shot, "cloud", 20 + i, 0)); ctx.restore(); });
    });
    layer("back", plates.back, () => { if (!set.bg.length || !look.live) return;
      ctx.save();
      if (shot.sign && set.board) { // nothing floats over words
        const b = set.board;
        ctx.beginPath();
        ctx.rect(-BLEED, -BLEED, PLATE.w, PLATE.h);
        ctx.rect(b.x - 24, b.y - 24, b.w + 48, b.h + 48);
        ctx.clip("evenodd");
      }
      look.live(ctx, shot, plates.wall, time * this.ease);
      ctx.restore();
    });
    layer("mid", plates.mid);
    ctx.save();
    apply(ctx, cam);
    for (const e of shot.extras) this.person(ctx, look.extras[e.who]!, e, extraAt(e, acted * (this.calm ? 0.6 : 1)), undefined, this.job(shot, "extra", 0, two, e.x), time + (e.seed % 5) * 0.09);
    for (const c of shot.cast) {
      const spec = this.specOf(c);
      if (!spec) continue;
      ctx.save();
      if (c.lies) { ctx.beginPath(); ctx.rect(-BLEED, -BLEED, BED.covered + BLEED, PLATE.h); ctx.clip(); } // the rest is under the covers
      this.person(ctx, spec, c, this.posed(shot, c, acted), c.thing, this.job(shot, "person", 0, two, c.x), time);
      ctx.restore();
    }
    const things = () => shot.props.forEach((p, i) => {
      const { k, a, on } = signPop(shot.enter === "trans" && !this.calm ? s + 0.02 : 9, i, shot.seed); // things land too
      if (!on) return;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(a * 0.5);
      ctx.scale(p.k * (2 - k), p.k * k);
      this.paint(ctx, p.def.draw(), this.job(shot, "prop", 90, two, p.x));
      ctx.restore();
    });
    if (!set.surface) things();
    if (plates.front) plate(plates.front);
    if (set.surface) things();
    for (const c of shot.cast) if (!c.lies) this.marks(ctx, marksFor(c.part, c.x, c.y, acted, undefined, look.face), shot, two);
    ctx.restore();
    if (plates.near) {
      const n = foregroundSlide(cam, shot.cam(shot.a + (shot.b - shot.a) * 0.4), plates.side);
      ctx.save();
      ctx.translate(FRAME.w / 2 + n.x, FRAME.h / 2 + n.y);
      ctx.rotate(n.a);
      ctx.scale(n.s, n.s);
      ctx.drawImage(plates.near, -FRAME.w / 2 - NEAR_PAD, -FRAME.h / 2 - NEAR_PAD, FRAME.w + NEAR_PAD * 2, FRAME.h + NEAR_PAD * 2);
      ctx.restore();
    }
    look.over?.(ctx, shot, f * this.ease, s, cam);
  }

  /** The words of a sign, a line at a time. */
  private sign(ctx: Ctx, shot: FlatShot, since: number): void {
    const b = shot.set.board!;
    const { font, ink, under } = this.look.sign;
    const fit = fitText(shot.sign!.toUpperCase(), b.w * 0.86, b.h * 0.8, measurer(ctx, font));
    ctx.font = font(fit.size);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fit.lines.forEach((line, i) => {
      const pop = this.calm ? { on: true, k: 1, a: 0 } : signPop(since, i, shot.seed);
      if (!pop.on) return;
      ctx.save();
      if (this.calm) ctx.globalAlpha = easeInOut((since + 0.1 - i * 0.3) / 0.6); // a line at a time, as if it were being painted
      ctx.translate(b.x + b.w / 2, b.y + b.h / 2 + (i - (fit.lines.length - 1) / 2) * fit.size * 1.12 + fit.size * 0.04);
      ctx.rotate(pop.a);
      ctx.scale(pop.k, pop.k);
      if (under) { ctx.fillStyle = under(shot.light); ctx.fillText(line, fit.size * 0.06, fit.size * 0.05); }
      ctx.fillStyle = ink(shot.light);
      ctx.fillText(line, 0, 0);
      ctx.restore();
    });
  }

  private marks(ctx: Ctx, marks: readonly Mark[], shot: FlatShot, two: number): void {
    marks.forEach((m, i) => {
      if (m.alpha <= 0.02 || m.len < 1) return;
      const [c, q] = [Math.cos(m.a) * m.len / 2, Math.sin(m.a) * m.len / 2];
      const p = m.round ? ellipse(m.x, m.y, m.len / 2, m.wid / 2, 18, 0, TAU, m.a) : limb([[m.x - c, m.y - q], [m.x + c, m.y + q]], m.wid);
      ctx.save();
      ctx.globalAlpha = m.alpha;
      this.paint(ctx, [{ p, c: m.c }], this.job(shot, "mark", i + (two % 3), two));
      ctx.restore();
    });
  }

  /** One of the cast as this shot dresses them. Kept, since styles remember what they worked out for a spec. */
  private specOf(c: FlatCast): S | undefined {
    const have = this.specs.get(c);
    const def = this.look.cast[looksLike(c)];
    if (have || !def) return have;
    const dress = this.look.dress ?? (dressFigure as unknown as NonNullable<Look<S>["dress"]>);
    const made = clothed(def.spec as S & object, c, (s, w) => dress(s, w) as S & object);
    this.specs.set(c, made);
    return made;
  }

  /** Somebody at a desk rests their hands on it; somebody in bed sleeps. */
  private posed(shot: FlatShot, c: FlatCast, s: number): Actor {
    const a = actAt(c.part, s);
    return c.lies ? asleepShut(a, c.face) : shot.set.posture === "sit" ? seated(a) : a;
  }

  private person(ctx: Ctx, spec: S, at: { x: number; y: number; h: number; lies?: boolean }, a: Actor, holds: FlatProp | undefined, job: Job, t: number): void {
    const { look } = this;
    const k = at.h / PROP_UNIT;
    const air = Math.min(1, Math.max(0, -a.dy / at.h)); // the shadow stays on the floor and shrinks
    ctx.save();
    ctx.translate(at.x + a.dx, at.y);
    if (at.lies) { ctx.translate(0, -at.h * HEAD_AT); ctx.rotate((LIE * Math.PI) / 180); ctx.translate(0, at.h * HEAD_AT); }
    ctx.save();
    ctx.globalAlpha = at.lies ? 0 : 1 - air * 0.7;
    ctx.fillStyle = look.shadow;
    ctx.beginPath(); ctx.ellipse(6 * k, 4 * k, 88 * k * (1 - air * 0.5), 11 * k, 0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.translate(0, a.dy);
    ctx.rotate(a.turn);
    ctx.scale(k * a.sx, k * a.sy);
    const groups: Groups = look.parts(spec, { g: a.g, facing: a.facing, look: a.look, t, ...(holds ? { holds } : {}) }, job.light);
    const paint = (shapes: readonly Shape[], seed: number) => this.paint(ctx, shapes, { ...job, seed });
    if (look.figure) look.figure(ctx, groups, paint, job);
    else { paint(groups.behind, 300); paint(groups.body, 340); paint(groups.head, 400); paint(groups.front, 500); }
    ctx.restore();
  }
}
