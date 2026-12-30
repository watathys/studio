// Draws an impasto film, one frame at a time. The places are painted once per shot (plates.ts) and slide as layers; the
// people are painted afresh on twos as they act. Shadows, marks, rain and reflections are live strokes. Between places
// the two paintings are put together on a 2D canvas, or the new one is knifed over the old.
import type { Drawer } from "../flat/CanvasFilm";
import { actAt, extraAt, type Actor } from "../flat/act";
import { FRAME, layerCam, LAYERS, signPop, type FlatCam } from "../flat/camera";
import { paint, rgb } from "../flat/color";
import { compose } from "../flat/composite";
import { foregroundSlide } from "../flat/foreground";
import { marksFor, type Mark } from "../flat/fx";
import { hash } from "../flat/geom";
import { asleepShut, LIE, seated } from "../flat/posture";
import { flatShotIndexAt, HEAD_AT, PROP_UNIT, type FlatCast, type FlatPlan, type FlatShot } from "../flat/plan";
import { outgoing, transitionAt, type TransFrame } from "../flat/transitions";
import { BRUSH, DAB, Impasto, KNIFE, LIGHTING, LINE, Strokes, type Affine, type Rgb } from "./engine";
import { PALETTE } from "./palette";
import { LAY_SECONDS, Painter, type Painted, type Plates } from "./plates";

const SCREEN: FlatCam = { x: FRAME.w / 2, y: FRAME.h / 2, zoom: 1, roll: 0 };
const RAIN = 120;
const LAID = LAY_SECONDS + 0.45;
const unit = (hex: string): Rgb => rgb(hex).map((v) => v / 255) as unknown as Rgb;
const SHADE = unit("#241a3a");
const DROP = unit("#c8d4f2");

const times = (a: Affine, b: Affine): Affine => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
/** A thing drawn about (0, 0), put at (x, y), turned and scaled. */
const set = (x: number, y: number, a: number, sx: number, sy = sx): Affine => { const [c, s] = [Math.cos(a), Math.sin(a)]; return [c * sx, s * sx, -s * sy, c * sy, x, y]; };
const isWet = (s: FlatShot): boolean => s.set.id === "street" && (s.light === "dusk" || s.light === "night");

interface Acting { cast: FlatCast; a: Actor; m: Affine; paint: Painted | null }
const canvas2d = (): OffscreenCanvasRenderingContext2D => new OffscreenCanvas(FRAME.w, FRAME.h).getContext("2d")!;

export class ImpastoDrawer implements Drawer {
  private readonly gl: Impasto;
  private readonly easel = new OffscreenCanvas(FRAME.w, FRAME.h);
  private readonly out: CanvasRenderingContext2D;
  private readonly from = canvas2d();
  private readonly painter: Painter;
  private readonly live = new Strokes(512);
  private plates: Plates[] = [];
  /** this moment's drawing of each person, kept for the second frame it is shown */
  private drawn = new Map<string, { two: number; paint: Painted }>();

  constructor(canvas: HTMLCanvasElement, private readonly plan: FlatPlan) {
    const out = canvas.getContext("2d");
    if (!out) throw new Error("impasto: no 2D canvas");
    this.out = out;
    this.gl = new Impasto(this.easel, FRAME.w, FRAME.h);
    this.painter = new Painter(this.gl);
  }

  frame(f: number): void {
    const i = flatShotIndexAt(this.plan, f);
    const shot = this.plan.shots[i]!;
    const since = (f - shot.placed.a) / this.plan.fps;
    const prev = this.plan.shots[i - 1];
    const own = shot.trans?.kind === "signature" && prev && since < LAID ? since : undefined;
    const t = own === undefined && shot.trans && prev ? transitionAt(shot.trans, f - shot.placed.a) : null;
    if (t && prev) this.between(t, prev, shot, f, outgoing(shot.trans!, shot.placed.a, f));
    else {
      this.gl.begin();
      if (own !== undefined && prev) this.picture(prev, f);
      this.picture(shot, f, own);
      this.gl.finish(LIGHTING);
      this.out.setTransform(1, 0, 0, 1, 0, 0);
      this.out.drawImage(this.easel, 0, 0);
    }
    this.forget(Math.floor(f / 2));
  }

  dispose(): void {
    this.plates.forEach((p) => this.painter.free(p));
    this.plates = [];
    this.forget(Infinity);
    this.gl.dispose();
  }

  /** Both paintings, cut along a ragged edge as a loaded knife leaves it. */
  private between(t: TransFrame, prev: FlatShot, shot: FlatShot, f: number, was: number): void {
    const render = (s: FlatShot, at: number) => { this.gl.begin(); this.picture(s, at); this.gl.finish(LIGHTING); };
    if (t.layers.some((l) => l.pic === "from")) { render(prev, was); this.from.drawImage(this.easel, 0, 0); }
    if (t.layers.some((l) => l.pic === "to")) render(shot, f);
    compose(this.out, t, (which) => (which === "from" ? this.from.canvas : this.easel), 22);
    if (!t.deco.length) return;
    // the bars of a transition are cut out of a sheet of wet paint, then coloured
    this.gl.begin();
    this.swipe(shot, t.u);
    this.gl.finish(LIGHTING);
    for (const d of t.deco) {
      this.out.save();
      this.out.setTransform(1, 0, 0, 1, 0, 0);
      this.out.beginPath();
      d.p.forEach(([x, y], i) => { const [jx, jy] = [(hash(i, 1, 5) - 0.5) * 16, (hash(i, 2, 5) - 0.5) * 16]; if (i) this.out.lineTo(x + jx, y + jy); else this.out.moveTo(x + jx, y + jy); });
      this.out.closePath();
      this.out.clip();
      this.out.drawImage(this.easel, 0, 0);
      this.out.globalAlpha = 0.45;
      this.out.globalCompositeOperation = "color";
      this.out.fillStyle = paint(PALETTE, d.c);
      this.out.fillRect(0, 0, FRAME.w, FRAME.h);
      this.out.restore();
    }
  }

  private forget(two: number): void {
    for (const [key, d] of this.drawn) if (d.two !== two) { this.painter.drop(d.paint); this.drawn.delete(key); }
  }

  private platesOf(shot: FlatShot): Plates {
    const have = this.plates.find((p) => p.shot === shot);
    if (have) return have;
    const made = this.painter.plates(shot);
    this.plates.slice(0, -1).forEach((p) => this.painter.free(p));
    this.plates = [...this.plates.slice(-1), made];
    return made;
  }

  /** Where everyone is now, and the drawing of them that is up. */
  private acting(shot: FlatShot, zoom: number, f: number): Acting[] {
    const two = Math.floor(f / 2);
    const at = (frame: number) => Math.max(0, frame / this.plan.fps - shot.a);
    return shot.cast.map((cast) => {
      const pose = (s: number): Actor => { const x = actAt(cast.part, s); return cast.lies ? asleepShut(x, cast.face) : shot.set.posture === "sit" ? seated(x) : x; };
      const a = pose(at(f));
      const k = cast.h / PROP_UNIT;
      const key = `${shot.placed.index}:${cast.slot}`;
      const have = this.drawn.get(key);
      const paint = have?.two === two ? have.paint : this.painter.actor(shot, cast, pose(at(two * 2)), cast.thing, zoom * k, shot.seed + 500 + cast.slot * 37);
      if (paint && paint !== have?.paint) { if (have) this.painter.drop(have.paint); this.drawn.set(key, { two, paint }); }
      return { cast, a, paint, m: cast.lies ? times(set(cast.x, cast.y - cast.h * HEAD_AT, (LIE * Math.PI) / 180, 1), set(0, cast.h * HEAD_AT, 0, k)) : set(cast.x + a.dx, cast.y + a.dy, a.turn, k * a.sx, k * a.sy) };
    });
  }

  /** `since`: seconds since this picture started going down over the last one; none = it is finished. */
  private picture(shot: FlatShot, f: number, since?: number): void {
    const p = this.platesOf(shot);
    const t = f / this.plan.fps;
    const s = t - shot.a;
    const cam = shot.cam(t);
    this.put(p.back, layerCam(cam, LAYERS.back), undefined, since);
    const layer = shot.set.board?.layer;
    if (layer === "back" && shot.signShown(t)) this.words(p, shot, layerCam(cam, LAYERS.back), s);
    if (p.mid) this.put(p.mid, layerCam(cam, LAYERS.mid), undefined, since === undefined ? undefined : since - 0.05);
    if (layer === "mid" && shot.signShown(t)) this.words(p, shot, layerCam(cam, LAYERS.mid), s);
    const there = since === undefined ? 1 : Math.min(1, since / LAY_SECONDS);
    if (isWet(shot)) this.reflections(shot, cam, t, there);
    const people = this.acting(shot, p.zoom, f);
    const extras = shot.extras.map((e) => ({ e, a: extraAt(e, s) }));
    this.shadows([...extras.map(({ e, a }) => ({ x: e.x + a.dx, y: e.y, h: e.h, dy: a.dy })), ...people.filter(({ cast }) => !cast.lies).map(({ cast, a }) => ({ x: cast.x + a.dx, y: cast.y, h: cast.h, dy: a.dy }))], cam, there);
    extras.forEach(({ e, a }, i) => {
      const k = e.h / PROP_UNIT;
      const step = a.g.feet[0][0] / 58; // a stroll, as a puppet does it: a waddle and a bounce
      this.put(p.extras[i]!, cam, set(e.x + a.dx, e.y + a.dy - 9 * Math.abs(step), a.g.lean * 0.7 + 0.035 * step, k, k * (1 - a.g.crouch * 0.002)), since);
    });
    for (const x of people) if (x.paint) this.put(x.paint, cam, x.m);
    const things = () => shot.props.forEach((q, i) => {
      const pop = signPop(shot.trans ? s + 0.02 : 9, i, shot.seed);
      if (pop.on) this.put(p.props[i]!, cam, set(q.x, q.y, pop.a * 0.5, q.k * (2 - pop.k), q.k * pop.k));
    });
    if (!shot.set.surface) things();
    if (p.front) this.put(p.front, cam, undefined, since);
    if (shot.set.surface) things();
    this.marks(shot.cast.filter((c) => !c.lies).flatMap((c) => marksFor(c.part, c.x, c.y, s)), cam);
    if (p.near) {
      const n = foregroundSlide(cam, shot.cam(shot.a + (shot.b - shot.a) * 0.4), shot.seed % 2 ? 1 : -1);
      const m = set(0, 0, n.a, n.s);
      const [cx, cy] = [FRAME.w / 2, FRAME.h / 2];
      this.put(p.near, SCREEN, [m[0], m[1], m[2], m[3], cx + n.x - m[0] * cx - m[2] * cy, cy + n.y - m[1] * cx - m[3] * cy], since);
    }
    if (isWet(shot)) this.rain(t, there);
  }

  private put(q: Painted, cam: FlatCam, m?: Affine, since?: number): void {
    const { gl } = this;
    const o = { cam, ...(m ? { m } : {}) };
    const at: Affine = m ? times(m, [1, 0, 0, 1, q.region.x, q.region.y]) : [1, 0, 0, 1, q.region.x, q.region.y];
    const solid = since === undefined ? 1 : Math.min(1, Math.max(0, (since - LAY_SECONDS * 0.45) / (LAY_SECONDS * 0.5)));
    if (solid > 0) gl.under(q.base, q.region.w, q.region.h, { cam, m: at, alpha: solid });
    gl.draw(q.strokes, since === undefined ? o : { ...o, t: since, appear: 0 });
    if (q.top && solid > 0) gl.under(q.top, q.region.w, q.region.h, { cam, m: at, alpha: solid }, true);
  }

  private words(p: Plates, shot: FlatShot, cam: FlatCam, s: number): void {
    p.lines.forEach((l, i) => {
      const pop = signPop(shot.enter === "match" ? 9 : s, i, shot.seed);
      if (pop.on) this.gl.under(l.tex, l.w, l.h, { cam, m: times(set(l.x, l.y, pop.a, pop.k), [1, 0, 0, 1, -l.w / 2, -l.h / 2]) }, true);
    });
  }

  private marks(marks: readonly Mark[], cam: FlatCam): void {
    const s = this.live;
    s.clear();
    marks.forEach((m, i) => { if (m.len > 1) s.push({ x: m.x, y: m.y, ang: m.a, len: m.len * 1.15, wid: m.wid * 1.5, c: unit(paint(PALETTE, m.c)), seed: i, type: m.round ? DAB : KNIFE, alpha: m.alpha, hgt: 1.4 }); });
    this.gl.drawNow(s, { cam });
  }

  private shadows(people: readonly { x: number; y: number; h: number; dy: number }[], cam: FlatCam, alpha: number): void {
    const s = this.live;
    s.clear();
    people.forEach((p, n) => {
      const air = Math.min(1, -p.dy / p.h);
      const k = (p.h / PROP_UNIT) * (1 - 0.5 * Math.max(0, air));
      const a = alpha * (1 - 0.7 * Math.max(0, air));
      s.push({ x: p.x + 22 * k, y: p.y + 4 * k, len: 190 * k, wid: 26 * k, c: SHADE, seed: n, type: DAB, alpha: 0.5 * a, hgt: 0.3 });
      for (let i = 0; i < 3; i++) s.push({ x: p.x + (50 + i * 18) * k, y: p.y + (6 + i * 5) * k, len: (170 - i * 30) * k, wid: 12 * k, c: SHADE, seed: n + i, type: KNIFE, alpha: 0.34 * a, hgt: 0.4 });
    });
    this.gl.drawNow(s, { cam });
  }

  /** Stacks of short level dabs under every lamp, breathing sideways a little. */
  private reflections(shot: FlatShot, cam: FlatCam, t: number, alpha: number): void {
    const s = this.live;
    s.clear();
    const top = shot.set.floorY + 40;
    shot.set.lamps.forEach((l, n) => {
      for (let i = 0; i < 26; i++) {
        const r = (k: number) => hash(i, n, k);
        const y = top + i * 26 + r(1) * 10;
        const wide = (l.always ? 190 : 74) * (0.5 + r(2) * 0.8) * (1 + i * 0.02);
        s.push({ x: l.x + (r(3) - 0.5) * 50 + Math.sin(t * 1.8 + i * 1.3) * 6, y, ang: (r(4) - 0.5) * 0.1, len: wide, wid: 11 + r(5) * 9, c: unit(r(6) > 0.5 ? PALETTE.glow : "#f2a24a"), seed: r(7) * 100, type: KNIFE, alpha: alpha * 0.7 * (1 - i / 30), hgt: 0.7 });
      }
    });
    this.gl.drawNow(s, { cam: layerCam(cam, LAYERS.mid), wet: 0.8 });
  }

  private rain(t: number, alpha: number): void {
    const s = this.live;
    s.clear();
    for (let i = 0; i < RAIN; i++) {
      const r = (k: number) => hash(i, k, 77);
      const near = r(1);
      const speed = 1500 + near * 1300;
      const y = ((r(2) * 2200 + t * speed) % 2200) - 140;
      s.push({ x: r(3) * 1240 - 40 - y * 0.1, y, ang: 1.67, len: 46 + near * 70, wid: 1.8 + near * 2.2, c: DROP, seed: i, type: LINE, alpha: alpha * (0.22 + near * 0.3) });
    }
    this.gl.drawNow(s, { cam: SCREEN, wet: 0.6 });
  }

  /** Slabs of wet paint dragged across everything. */
  private swipe(shot: FlatShot, u: number): void {
    const s = this.live;
    s.clear();
    const colors = [PALETTE.accent3, PALETTE.accent2, PALETTE.accent, PALETTE.white].map(unit);
    for (let i = 0; i < 90; i++) {
      const r = (k: number) => hash(i, shot.seed % 97, k);
      s.push({ x: r(1) * 1300 - 110 + u * 200, y: r(2) * 1920, ang: (r(3) - 0.5) * 0.1, len: 620 + r(4) * 500, wid: 50 + r(5) * 70, c: colors[i % 4]!, seed: r(6) * 100, type: BRUSH, alpha: 1 });
    }
    this.gl.drawNow(s, { cam: SCREEN });
  }
}
