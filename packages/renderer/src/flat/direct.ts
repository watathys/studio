// The director: decides, shot by shot, how each flat film moves. How people arrive, what they do on the beat, when the
// view jumps and how one place turns into the next. It draws from shuffled bags, so nothing comes round again until
// everything else has been used, and it lands its beats on spoken words. The same list always gives the same film.
import type { Pace, Shot } from "@lore/shared";
import { actAt, handAt, isLow, nextPose, type Accent, type Entrance, type Part, type Reach } from "./act";
import { CALM_CLOSE, GLIDE_OVER, TEMPO } from "./calm";
import { FRAME, layerCam, LAYERS, toScreen, type FlatRig, type Reframe, type View } from "./camera";
import { hash, hashStr, rng } from "./geom";
import { boardView, peopleView, type FlatCast, type FlatShot } from "./plan";
import type { FlatSet } from "./sets";
import { CALM_SIGNATURE, FRAMES, type Box, type Transition, type TransKind } from "./transitions";

type Stood = Omit<FlatCast, "part">;

/** Everything once, in a shuffled order, before anything comes back. */
class Bag<T> {
  private left: T[] = [];
  private last: T | undefined;
  constructor(private readonly all: readonly T[], private readonly rnd: () => number) {}
  next(ok: (x: T) => boolean = () => true): T {
    let i = this.left.findIndex(ok);
    if (i < 0) {
      const fresh = this.all.map((x) => ({ x, r: this.rnd() })).sort((p, q) => p.r - q.r).map((q) => q.x);
      this.left = [...this.left, ...fresh.filter((x) => !this.left.includes(x))];
      i = this.left.findIndex((x) => ok(x) && x !== this.last);
      if (i < 0) i = Math.max(0, this.left.findIndex(ok));
    }
    const got = this.left[i]!;
    this.left = this.left.filter((_, n) => n !== i);
    this.last = got;
    return got;
  }
}

const ENTRANCES: readonly Entrance[] = ["walk", "slide", "hop", "pop", "spin"];
const ACCENTS: readonly Accent[] = ["hop", "double", "step", "lean_in", "shake", "slump"];
const LIVELY = new Set<Accent>(["hop", "double", "step", "lean_in"]);
const QUIET = new Set<Accent>(["lean_in", "shake", "slump", "step"]);
/** A hard cut takes its turn too: on its own it would be dull, between two big moves it is a rest. */
const KINDS: readonly (TransKind | "cut")[] = ["cut", "whip_x", "whip_y", "slam", "split", "strips", "fall", "iris", "spin", "bars", "signature"];
/** What a peaceful film draws from instead: people are there already or stroll in, and one place melts or slides into the next. */
const CALM_ENTRANCES: readonly Entrance[] = ["there", "walk"];
const CALM_ACCENTS: readonly Accent[] = ["step", "lean_in", "slump"];
const CALM_KINDS: readonly (TransKind | "cut")[] = ["cut", "dissolve", "slide", "curtain", "wipe", "rise", "signature"];
const CALM_BEAT = 2; // seconds
const CALM_SECOND_VIEW = 3.2; // a shot this long gets a second view, seconds
const READ = 0.85; // seconds
const TITLE_FOOT = 440; // how far down the frame a title reaches, pixels
/** Moves that already change the view half way. */
const STILL = "push";
const TURNS = new Set(["punch_in", "tilt_reveal"]);
const BEAT = 1.15; // seconds of one view, about

/** Does this view show the whole sign? Half a word on a board looks like a mistake, so then the words are left out. */
export function wholeSign(set: FlatSet, v: View): boolean {
  const b = set.board;
  if (!b) return true;
  const c = layerCam({ ...v, roll: 0, par: 1.3 }, LAYERS[b.layer]);
  const [x0, y0] = toScreen(c, b.x, b.y);
  const [x1, y1] = toScreen(c, b.x + b.w, b.y + b.h);
  const inside = (a: number, z: number, size: number) => Math.max(0, Math.min(z, size) - Math.max(a, 0)) / (z - a);
  const seen = inside(x0, x1, FRAME.w) * inside(y0, y1, FRAME.h);
  return seen > 0.97;
}
/** The sign and whoever it is about, as close as they both fit. */
function signAndLead(set: FlatSet, c: Stood): View | null {
  const b = set.board;
  if (!b) return null;
  const [lo, hi] = [Math.min(b.x - 60, c.x - c.h * 0.2), Math.max(b.x + b.w + 60, c.x + c.h * 0.2)];
  const [top, foot] = [b.y - 120, c.y - c.h * 0.35];
  return { x: (lo + hi) / 2, y: (top + foot) / 2 + 60, zoom: Math.min(FRAME.w / (hi - lo), (FRAME.h * 0.8) / (foot - top), 2.2) };
}

export interface StageInput { shot: Shot; set: FlatSet; cast: readonly Stood[]; sign: string | null; view: View; a: number; b: number; words: readonly number[]; prev: FlatShot | null; /** the same place goes on: nobody arrives again */ kept: boolean; /** it starts on a hard cut: nobody may be missing */ hard: boolean }

export class Director {
  private readonly entrances: Bag<Entrance>;
  private readonly accents: Bag<Accent>;
  private readonly kinds: Bag<TransKind | "cut">;
  /** peaceful or steady: nothing snaps, drops in or shakes */
  private readonly calm: boolean;
  private readonly tempo: number;
  private side: 1 | -1 = 1;
  private sincePortal = 9;
  private lastKind: TransKind | "cut" | null = null;

  constructor(private readonly seed: number, /** how much farther out and higher this style's people hold things than the shared rig says, of 560 */ private readonly hold: readonly [number, number] = [0, 0], private readonly reach?: Reach, pace: Pace = "lively", /** the only ways a peaceful style changes place, if it does not want them all */ softChanges: readonly (TransKind | "cut")[] = CALM_KINDS) {
    const r = rng(seed + 3);
    this.calm = pace !== "lively";
    this.tempo = TEMPO[pace];
    this.entrances = new Bag(this.calm ? CALM_ENTRANCES : ENTRANCES, r);
    this.accents = new Bag(this.calm ? CALM_ACCENTS : ACCENTS, r);
    this.kinds = new Bag(this.calm ? softChanges : KINDS, r);
  }

  /** Moments inside the shot where something new happens, each on a spoken word if there is one near. */
  private beats(a: number, b: number, words: readonly number[]): number[] {
    const D = b - a;
    const n = D < (this.calm ? 1.6 / this.tempo : 0.95) ? 0 : Math.max(1, Math.round(D / (this.calm ? CALM_BEAT / this.tempo : BEAT)) - 1);
    return Array.from({ length: n }, (_, i) => {
      const want = a + (D * (i + 1)) / (n + 1);
      const word = words.filter((w) => Math.abs(w - want) < 0.28).sort((p, q) => Math.abs(p - want) - Math.abs(q - want))[0];
      return word ?? want;
    });
  }

  stage(q: StageInput): { parts: Part[]; rig: FlatRig } {
    const { shot, cast, a, b } = q;
    const side = (this.side = (this.side * -1) as 1 | -1);
    const beats = this.beats(a, b, q.words);
    const tight = shot.camera.framing === "close" || shot.camera.framing === "insert";
    const move = this.calm && q.sign && !TURNS.has(shot.camera.move) ? STILL : shot.camera.move; // words to read: the camera only drifts
    const words = !!shot.text?.some((t) => t.kind !== "sign"); // words laid over the picture: nobody jumps into them
    const reframes = this.reframes(q, beats, side);
    const close = (at: number) => (reframes.filter((r) => r.at <= at + 0.01).pop()?.view ?? q.view).zoom > 1.9; // a jump would leave the frame
    const parts = cast.map((c, i): Part => {
      const low = isLow(c.face);
      const calm = new Set<Entrance>(["walk", "slide", "pop", "there"]);
      const here = q.kept || (!q.prev && i === 0);
      const entrance: Entrance = here ? "there" : move === "track" && i === 0 && !tight ? "walk"
        : this.entrances.next((e) => (low ? calm.has(e) : true) && (tight ? e === "slide" || e === "pop" || e === "there" : true));
      const from = cast.length > 1 ? (c.facing === 1 ? -1 : 1) : ((-side) as 1 | -1);
      return {
        ...(this.calm ? { calm: true, tempo: this.tempo, ...(q.sign || shot.text?.some((t) => t.kind === "title") ? { wordsAbove: true } : {}) } : {}),
        pose: c.pose, then: nextPose(c.pose, c.face), face: c.face, ...(c.holds ? { holds: c.holds } : {}), facing: c.facing, entrance, from,
        delay: (!q.prev ? 0 : q.hard ? -0.16 : 0.02) + i * 0.14, h: c.h, seed: hashStr(`${shot.id}${c.char}`) + i,
        beats: beats.map((at) => ({ at: at - a + i * 0.14, do: this.accents.next((x) => (low ? QUIET : LIVELY).has(x) && !(this.calm && x === "step" && (tight || cast.length > 1)) && !(x === "hop" && (tight || words || close(at)))) })),
      };
    });
    const jolts = parts.filter((p) => p.entrance === "hop").map((p) => a + p.delay + 0.2);
    return {
      parts,
      rig: {
        ...(this.calm ? { calm: true, tempo: this.tempo } : {}),
        view: q.view, move, k: shot.camera.intensity, side, a, b, beat: beats[0] ?? a + (b - a) * 0.4, seed: this.seed + hashStr(shot.id), jolts,
        first: move === "tilt_reveal" && q.sign && shot.camera.framing !== "insert" ? boardView(q.set) ?? undefined : undefined,
        reframes,
      },
    };
  }

  /** Second views: the other person's reaction, a face, the thing they hold, the sign, or back out to the whole place. */
  private reframes(q: StageInput, beats: readonly number[], side: 1 | -1): Reframe[] {
    const { cast, shot } = q;
    if (!cast.length) return [];
    if (this.calm) return this.secondLook(q, beats);
    const planned = TURNS.has(shot.camera.move) ? beats.slice(1) : (shot.camera.move === "track" || shot.camera.move === "crane_up") && q.b - q.a < 1.8 ? [] : beats;
    // words on a board get time to be read before the view leaves them
    const usable = q.sign ? [...new Set(planned.map((at) => Math.max(at, q.a + READ)))].filter((at) => at < q.b - 0.4) : planned;
    const faces = cast.map((c): View => { const v = peopleView([c], "close"); return { ...v, x: v.x - (c.facing || side) * -26, zoom: 2.35 }; });
    const nearer = faces.map((v): View => ({ ...v, y: v.y - 10, zoom: 3 }));
    const title = !!shot.text?.some((t) => t.kind === "title");
    const crown = Math.min(...cast.map((c) => c.y - c.h * 1.08));
    const under = (v: View): View => (title ? { ...v, y: Math.min(v.y, crown + (960 - TITLE_FOOT) / v.zoom) } : v);
    const all: View[] = [
      ...[...faces].reverse(), ...[...nearer].reverse(), // the listener first
      peopleView(cast, "medium"), peopleView(cast, "wide"),
      ...cast.flatMap((c): View[] => (c.holds ? [{ x: c.x + (c.facing || 1) * c.h * 0.12, y: c.y - c.h * 0.64, zoom: 2.9 }] : [])),
      ...(q.sign && !title ? [signAndLead(q.set, cast[0]!)].flatMap((v) => (v ? [v] : [])) : []),
    ].map(under);
    const far = (p: View, r: View) => Math.max(p.zoom / r.zoom, r.zoom / p.zoom) > 1.3 || Math.hypot(p.x - r.x, p.y - r.y) * p.zoom > 420;
    const out: Reframe[] = [];
    usable.forEach((at, i) => {
      const now = out[out.length - 1]?.view ?? q.view;
      const choices = all.filter((v) => far(v, now) && !out.some((o) => o.view === v));
      if (!choices.length) return;
      const r = hash(this.seed % 991, hashStr(shot.id) % 977, i);
      out.push({ at, view: choices[Math.floor(r * choices.length)]!, how: hash(this.seed % 991, at, 7) > 0.45 ? "cut" : "whip", roll: (i % 2 ? -1 : 1) * side * 0.04 });
    });
    return out;
  }

  /** A peaceful shot has one second look at most: a quiet cut to somebody's face, or a slow slide out to everyone. */
  private secondLook(q: StageInput, beats: readonly number[]): Reframe[] {
    const { cast, shot, view } = q;
    if (q.set.head) return []; // a bed or a giant head has its own views
    const at = beats.find((t) => t >= q.a + (q.sign ? READ * 2 : READ) && t < q.b - READ);
    if (at === undefined || q.b - q.a < CALM_SECOND_VIEW / this.tempo || TURNS.has(shot.camera.move) || shot.text?.some((t) => t.kind === "title")) return [];
    const listener = cast[cast.length - 1]!;
    const face = { ...peopleView([listener], "close"), zoom: CALM_CLOSE };
    const choices = view.zoom > 1.4 ? [peopleView(cast, "wide")] : [face, peopleView(cast, "medium")];
    const next = choices[Math.floor(hash(this.seed % 991, hashStr(shot.id) % 977) * choices.length)]!;
    if (Math.max(next.zoom / view.zoom, view.zoom / next.zoom) < 1.2) return [];
    return [{ at, view: next, how: next.zoom > view.zoom ? "cut" : "glide", roll: 0, over: GLIDE_OVER / this.tempo }];
  }

  /** How the film gets from `prev` into the next place; null = a hard cut. */
  transition(prev: FlatShot, whip: boolean, at: number, fps: number, length: number): Transition | null {
    this.sincePortal++;
    const seed = prev.seed + Math.round(at * 100);
    const door = this.door(prev, at);
    const kind = this.calm ? this.kinds.next((k) => k !== this.lastKind) : whip ? (this.lastKind === "whip_x" ? "whip_y" : "whip_x") : door && this.sincePortal > 3 ? "portal" : this.kinds.next((k) => k !== this.lastKind);
    if (kind === "portal") this.sincePortal = 0;
    this.lastKind = kind;
    if (kind === "cut") return null;
    const full = Math.round((this.calm && kind === "signature" ? CALM_SIGNATURE : FRAMES[kind]) / this.tempo);
    const lead = prev.cast[0];
    const cam = prev.cam(at);
    const [hx, hy] = lead ? toScreen(cam, lead.x, lead.y - lead.h * 0.86) : [540, 800];
    const eye: Box = { x: Math.min(980, Math.max(100, hx)), y: Math.min(1500, Math.max(200, hy)), w: 0, h: 0 };
    return { kind, frames: Math.max(5, Math.min(full, Math.round(length * fps * 0.4))), dir: hash(seed, 2) > 0.5 ? 1 : -1, seed, from: kind === "portal" ? door! : eye };
  }

  /** A lit screen or a framed board on screen that the next place can open in. */
  private door(prev: FlatShot, at: number): Box | null {
    const cam = prev.cam(at);
    const seen = (b: Box): Box | null => (b.w > 34 && b.x + b.w / 2 > 80 && b.x + b.w / 2 < 1000 && b.y + b.h / 2 > 120 && b.y + b.h / 2 < 1500 ? b : null);
    const holder = prev.cast.find((c) => c.holds === "phone");
    if (holder) {
      const k = holder.h / 560;
      const act = actAt(holder.part, at - prev.a);
      const [hx, hy] = handAt(holder.part, act, this.reach);
      const [x, y] = toScreen(cam, holder.x + hx + (act.facing === -1 ? -1 : 1) * (10 + this.hold[0]) * k, holder.y + hy - (29 + this.hold[1]) * k);
      const [w, h] = [42 * k * cam.zoom, 74 * k * cam.zoom];
      const phone = seen({ x: x - w / 2, y: y - h / 2, w, h });
      if (phone) return phone;
    }
    const b = prev.set.board;
    if (!b || !prev.set.back.length) return null;
    const c = layerCam(cam, LAYERS[b.layer]);
    const [x, y] = toScreen(c, b.x, b.y);
    return seen({ x, y, w: b.w * c.zoom, h: b.h * c.zoom });
  }
}
