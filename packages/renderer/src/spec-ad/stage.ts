// Where everything in a spec ad is at any second. An ad never cuts: an element that is in the next moment too moves there,
// a new one grows out of another or comes in, and what lies on a card goes where the card goes.
import type { AdCamera, AdElement, AdLook, AdMoment } from "@lore/shared";
import { clamp, ease, easeOut, flow, gradient, mix, mixGradient, soft, spring, SPRINGS, type Gradient } from "./motion";
import { asDrawn, blendParts, frontOf, type DrawnPart } from "./parts";

/** One moment of the ad and the second it starts. */
export type Timed = { moment: AdMoment; start: number; end: number };

/** A move starts a breath before the beat, so that the beat is heard while it is fastest. */
export const LEAD_S = 0.11;
/** New things in one moment come in one after another. */
const STAGGER_S = 0.05;
/** What lies on a card waits until the card has opened. */
const ON_CARD_S = 0.1;
/** Words in the colours of a new background wait until it is there. */
const NEW_PAPER_S = 0.1;
export const LEAVE_S = 0.26;
/** A line goes word by word, and the next one comes when there is room for it. */
export const TEXT_LEAVES_S = 0.24;
const AFTER_LINE_S = 0.17;
/** How long before the next moment a melt starts, and how large the point of light is that everything goes into. */
export const MELT_S = 0.3;
const SPARK = { px: 104, fadesIn: 0.45, outS: 0.24, swells: 1.9 };
/** Radians a second. */
const SPIN = 3.4;
/** Degrees a second, for a solid that shows itself from all sides. */
const TURNTABLE = 38;
/** Two backgrounds this far apart, in lightness and colour, would go through grey: then the new one opens like a circle. */
const FAR_APART = 0.22;
const farApart = (a: string, b: string): boolean => {
  const [x, y] = [gradient(a).from, gradient(b).from];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) > FAR_APART;
};
/** The camera never stands still: it comes this much closer every second, but no more than `most` in one moment, leans towards where it goes next, and sways. */
const CLOSER = { perS: 0.05, most: 0.08 };
const AHEAD = 0.14;
/** Enough to feel alive. More and straight words look crooked. */
const CAMERA_SWAY = { tiltX: 0.6, tiltY: 0.9, roll: 0.1, px: 10 };
/** How much of a move is left for the glide. */
const GLIDE = { things: 0.14, travel: 0.13, camera: 0.36 };
/** However far something came, no more than this many pixels are left to glide. */
const GLIDE_PX = 44;
/** An icon in the middle of its tile may hardly be off it: everybody sees that. */
const GLIDE_ON_TILE_PX = 3;
/** Not everything about a thing arrives at once: that makes its path a curve, and lets a pill widen before it opens. */
const PACE: Partial<Record<(typeof NUMBERS)[number], number>> = { y: 0.8, h: 0.8, w: 1.12, rotate: 0.72, radius: 0.9 };
/** How far something leans into its move, in degrees and in degrees per pixel a second. */
const LEAN = { turn: 20, roll: 5, turnPer: 0.014, rollPer: 0.004 };
const BREATH = { turnX: 1.8, turnY: 2.4, px: 5 };
const FLOATS = { turnX: 4, turnY: 7, px: 20 };
/** How far below its place something new starts. */
const RISES = { free: 150, onCard: 34 };
/** Longer than any spring here takes to land. */
const REST_S = 1.6;

export type Geometry = { x: number; y: number; w: number; h: number; rotate: number; lift: number; opacity: number; size: number; radius: number; value: number; fill: Gradient; stroke: number; /** The colour of that line around it. */ edge: Gradient; /** Only solids turn and scale. */ turnX: number; turnY: number; scale: number };
/** What a flat thing on a solid turns around: the middle of the solid. */
export type Pivot = { x: number; y: number; lift: number; turnX: number; turnY: number; roll: number };
export type Drawn = Geometry & {
  key: string;
  el: AdElement;
  /** Seconds since it came in, for letters and strokes that draw themselves. */
  since: number;
  /** 0 while it is here, 1 when it is gone. */
  gone: number;
  /** The pieces of a solid. */
  parts?: DrawnPart[];
  pivot?: Pivot;
  /** From back to front, as in the moment that is on. */
  z: number;
  /** How big it has popped, 0 to about 1. */
  pop: number;
  /** Seconds it is on the stage. */
  stays: number;
  /** Seconds since it had to go. 0 while it is here. */
  leaving: number;
  /** How far it is out of focus because it is turning into something else, 0 to 1. */
  melted: number;
  /** It is the point of light of a melt, and shines this much. */
  shine?: number;
};

const NO_EDGE = "#ffffff00";
const geometryOf = (el: AdElement): Geometry => ({
  x: el.x, y: el.y, w: el.w, h: el.h, rotate: el.rotate ?? 0, lift: el.lift ?? 0, opacity: el.opacity ?? 1,
  size: el.kind === "text" ? el.size : 0,
  radius: el.kind === "box" || el.kind === "image" ? el.radius : el.kind === "ring" ? el.w / 2 : 0,
  value: el.kind === "progress" || el.kind === "ring" ? el.value : 0,
  stroke: el.kind === "box" ? (el.stroke?.width ?? 0) : 0,
  edge: gradient(el.kind === "box" ? (el.stroke?.color ?? NO_EDGE) : NO_EDGE),
  fill: gradient(el.kind === "box" ? el.fill : el.kind === "image" || el.kind === "solid" ? "#ffffff" : el.color),
  ...(el.kind === "solid" ? { turnX: el.turnX ?? 0, turnY: el.turnY ?? 0, scale: el.scale ?? 1 } : { turnX: 0, turnY: 0, scale: 1 }),
});

const NUMBERS = ["x", "y", "w", "h", "rotate", "lift", "opacity", "size", "radius", "value", "stroke", "turnX", "turnY", "scale"] as const;
/** Corners and lines do not swing past where they go: a round card would be square for a moment. */
const CALM: ReadonlySet<string> = new Set(["radius", "stroke", "opacity", "value", "turnX", "turnY", "scale"]);
/** A colour gets there first, so that light to dark is hardly ever seen grey. */
const COLOR_AHEAD = 1.9;
/** A white-hot point that opens into a dark card has its colour almost at once. */
const COOLS = 5;
/** How far something may swing past where it goes, however far it came. */
const PAST = { size: 0.09, px: 46 };
const settle = (value: number, target: number, room: number): number => target + room * Math.tanh((value - target) / room);
const swung = (k: (typeof NUMBERS)[number], from: number, to: number, p: number): number => {
  if (CALM.has(k)) return mix(from, to, Math.min(1, p));
  const value = mix(from, to, p);
  const past = (value - to) * (to - from) > 0;
  return past ? settle(value, to, k === "w" || k === "h" || k === "size" ? Math.max(4, Math.abs(to) * PAST.size) : PAST.px) : value;
};
/** `at` says how far a move is, at a pace of its own for each number, when it goes `far` pixels. */
const blend = (a: Geometry, b: Geometry, at: (pace: number, far?: number) => number, ahead = COLOR_AHEAD): Geometry => {
  const p = at(1);
  const numbers = Object.fromEntries(NUMBERS.map((k) => [k, swung(k, a[k], b[k], at(PACE[k] ?? 1, k === "x" || k === "y" || k === "w" || k === "h" ? Math.abs(b[k] - a[k]) : 0))])) as Record<(typeof NUMBERS)[number], number>;
  return { ...numbers, w: Math.max(2, numbers.w), h: Math.max(2, numbers.h), radius: Math.max(0, numbers.radius), opacity: clamp(numbers.opacity), value: clamp(numbers.value), stroke: Math.max(0, numbers.stroke), fill: mixGradient(a.fill, b.fill, p * ahead), edge: mixGradient(a.edge, b.edge, p * ahead) };
};

/** `child` was laid out on `home`. Where it is while that is on its way as `now`. */
function carried(child: Geometry, home: Geometry, now: Geometry): Geometry {
  const sx = now.w / home.w;
  const sy = now.h / home.h;
  const k = Math.min(sx, sy);
  return { ...child, x: now.x + (child.x - home.x) * sx, y: now.y + (child.y - home.y) * sy, w: child.w * k, h: child.h * k, size: child.size * k, radius: child.radius * k, scale: child.scale * k, lift: child.lift + now.lift - home.lift };
}

/** How large something that pops in is drawn. */
export const popped = (pop: number): number => (pop < 0.999 || pop > 1.001 ? 0.78 + 0.22 * pop : 1);
const shrunk = (g: Geometry, k: number): Geometry => ({ ...g, w: Math.max(0.01, g.w * k), h: Math.max(0.01, g.h * k) });
/** A solid is as large as its scale says, not as its box. */
const seenSize = (el: AdElement, g: Geometry): Geometry => (el.kind === "solid" ? { ...g, w: el.w * g.scale, h: el.h * g.scale } : g);
/** What is left of a solid that is going, in size. */
export const leftOf = (gone: number): number => (1 - gone) * (1 - gone);
/** Lighter than this is a light page, of 1. */
const LIGHT_PAGE = 0.62;
/** The camera is inside a solid this many screens wide. Nobody would see it go, only its edges rushing by. */
const AROUND_US = 2.2;

/** Draws back a little first, then goes faster and faster: how something is pulled away. */
const pull = (u: number): number => { const p = clamp(u); return Math.max(-0.05, 2.1 * p ** 3 - 1.1 * p ** 2); };
const ROUND = SPARK.px / 2;

const find = (moment: AdMoment | undefined, id: string | undefined): AdElement | undefined => (id ? moment?.elements.find((e) => e.id === id) : undefined);
const covers = (box: AdElement, x: number, y: number) => Math.abs(x - box.x) <= box.w / 2 && Math.abs(y - box.y) <= box.h / 2;

/** The card an element lies on: the nearest one under it that its middle is on. */
export function cardUnder(moment: AdMoment, id: string): AdElement | undefined {
  const at = moment.elements.findIndex((e) => e.id === id);
  const el = moment.elements[at];
  if (!el || el.kind === "solid" || (el.kind === "text" && el.pin)) return undefined;
  return moment.elements.slice(0, at).reverse().find((b) => (b.kind === "box" || b.kind === "image" || b.kind === "solid") && b.w * b.h > el.w * el.h * 1.02 && covers(b, el.x, el.y));
}

/** Where an element stands in a moment. What lies on a card that is tilted or lifted is laid out as if it were not, and goes with it. */
export function standing(moment: AdMoment, el: AdElement): Geometry {
  const own = geometryOf(el);
  const under = cardUnder(moment, el.id);
  if (!under) return own;
  const card = standing(moment, under);
  const turned = el.rotate === undefined && card.rotate !== 0;
  const turn = (card.rotate * Math.PI) / 180;
  const [dx, dy] = [own.x - card.x, own.y - card.y];
  return {
    ...own,
    ...(el.lift === undefined ? { lift: card.lift + (under.kind === "solid" ? frontOf(under.parts) * card.scale : 0) } : {}),
    ...(turned ? { rotate: card.rotate, x: card.x + dx * Math.cos(turn) - dy * Math.sin(turn), y: card.y + dx * Math.sin(turn) + dy * Math.cos(turn) } : {}),
  };
}

/** The same thing from one moment to the next. Text that says something else is something else. */
const sameThing = (a: AdElement | undefined, b: AdElement): boolean => !!a && a.kind === b.kind && (a.kind !== "text" || a.text === (b as typeof a).text) && (a.kind !== "icon" || a.name === (b as typeof a).name) && (a.kind !== "path" || a.d === (b as typeof a).d) && (a.kind !== "image" || JSON.stringify(a.cut) === JSON.stringify((b as typeof a).cut));

/** One element, from the moment it comes in to the last one it is in. */
type Run = { id: string; from: number; to: number; order: number };

/** Every run of the ad, in the order they are drawn. */
export function runsOf(moments: readonly AdMoment[]): Run[] {
  return moments.flatMap((m, i) =>
    m.elements.flatMap((el, order) => {
      if (sameThing(find(moments[i - 1], el.id), el)) return [];
      const more = moments.slice(i + 1).findIndex((next, k) => {
        const later = find(next, el.id);
        return !later || !sameThing(find(moments[i + k], el.id), later);
      });
      return [{ id: el.id, from: i, to: more < 0 ? moments.length - 1 : i + more, order }];
    }),
  );
}

/** What of the previous moment a new element grows out of: what it names, or what had its id before. */
const sourceOf = (moments: readonly AdMoment[], i: number, el: AdElement): AdElement | undefined => {
  const before = moments[i - 1];
  const own = find(before, el.id);
  // Text and icons that only change what they say roll over in their place.
  return find(before, el.from) ?? (own && own.kind !== el.kind ? own : undefined);
};

export class Stage {
  private readonly moments: readonly AdMoment[];
  private readonly runs: Run[];
  constructor(private readonly timed: readonly Timed[], private readonly look: Pick<AdLook, "feel" | "music"> & { touch?: string }) {
    this.moments = timed.map((t) => t.moment);
    this.runs = runsOf(this.moments);
  }

  private startOf = (i: number) => this.timed[i]!.start - LEAD_S;
  private readonly beat = (n = 0): number => (n * 60) / this.look.music.bpm;
  /** How far element `id` is on its way into moment `i`. */
  private move(t: number, i: number, id: string, pace = 1, far = 0, most = GLIDE_PX): number {
    const from = this.startOf(i) + this.beat(find(this.moments[i], id)?.wait);
    const { omega, zeta } = SPRINGS[this.look.feel];
    return flow(t - from, this.timed[i]!.end - from, { omega: omega * pace, zeta }, Math.min(GLIDE.things, most / Math.max(1, far)));
  }

  /** When a new element of moment `i` starts to come in. */
  entersAt(i: number, id: string): number {
    const moment = this.moments[i]!;
    const { wait, kind } = find(moment, id)!;
    // What opens out of the point of light does so at once.
    if (wait === undefined && this.melts(i) && find(moment, id)!.from === moment.melt) return this.startOf(i);
    if (wait !== undefined) {
      const card = cardUnder(moment, id);
      // The first moment has begun before the video does. What waits in it waits from the first picture on.
      const own = Math.max(i === 0 ? 0 : -Infinity, this.startOf(i)) + this.beat(wait);
      // Rings around a button lie on each other and still come from the inside out.
      return kind !== "box" && card && !sameThing(find(this.moments[i - 1], card.id), card) ? Math.max(own, this.entersAt(i, card.id) + ON_CARD_S) : own;
    }
    if (i === 0) return this.startOf(0);
    const fresh = moment.elements.filter((e) => e.wait === undefined && !sameThing(find(this.moments[i - 1], e.id), e) && !sourceOf(this.moments, i, e));
    const n = fresh.findIndex((e) => e.id === id);
    if (n < 0) return this.startOf(i);
    const onCard = !!cardUnder(moment, id);
    // However many there are, the last one is in well before the moment is over.
    const step = Math.min(STAGGER_S, (this.timed[i]!.end - this.timed[i]!.start) * 0.4 / Math.max(1, fresh.length));
    const before = this.moments[i - 1]!;
    const flips = farApart(before.bg[0], moment.bg[0]);
    const el = fresh[n]!;
    // A line waits until the one that was there is on its way out.
    const follows = el.kind === "text" && !this.melts(i) && before.elements.some((e) => e.kind === "text" && Math.abs(e.x - el.x) < (e.w + el.w) / 2 && Math.abs(e.y - el.y) < (e.h + el.h) / 2 && !sameThing(find(moment, e.id), e));
    return this.startOf(i) + n * step + Math.max(onCard ? ON_CARD_S : flips ? NEW_PAPER_S : 0, follows ? AFTER_LINE_S : 0);
  }

  /** Where the element of a run is, without what popping and leaving do to it. */
  private geometry(run: Run, t: number): Geometry {
    const first = find(this.moments[run.from], run.id)!;
    const source = sourceOf(this.moments, run.from, first);
    const own = standing(this.moments[run.from]!, first);
    const born = source ? blend({ ...(this.sparkInto(run.from, source.id) ?? this.sourceNow(run.from, source, t)), size: own.size ? own.size * Math.min(1.4, source.h / first.h) : 0, value: 0, turnX: own.turnX, turnY: own.turnY - (first.kind === "solid" ? 50 : 0), scale: first.kind === "solid" ? Math.min(source.w / first.w, source.h / first.h) * own.scale : 1, ...(first.kind === "box" ? {} : { fill: own.fill, radius: own.radius }) }, own, (pace, far) => this.move(t, run.from, run.id, pace, far), this.sparkInto(run.from, source.id) ? COOLS : COLOR_AHEAD) : this.onItsCard(run.from, first, own, t);
    return Array.from({ length: run.to - run.from }, (_, k) => run.from + k + 1).reduce((g, i) => {
      const el = find(this.moments[i], run.id)!;
      const there = standing(this.moments[i]!, el);
      const onTile = this.landsOnTile(i, el);
      return blend(g, onTile ? this.onItsCard(i, el, there, t) : there, (pace, far) => this.move(t, i, run.id, pace, far, onTile ? GLIDE_ON_TILE_PX : GLIDE_PX), COLOR_AHEAD);
    }, born);
  }

  /** An icon that was here already and goes to a tile that is new. */
  private landsOnTile(i: number, el: AdElement): boolean {
    const card = el.kind === "icon" ? cardUnder(this.moments[i]!, el.id) : undefined;
    return !!card && !sameThing(find(this.moments[i - 1], card.id), card);
  }

  /** What everything of moment `i - 1` that does not stay is pulled into, when moment `i` melts in. */
  private melts(i: number): AdElement | undefined {
    const into = this.moments[i]?.melt;
    return into && !find(this.moments[i], into) ? find(this.moments[i - 1], into) : undefined;
  }

  /** The point of light on the way into moment `i`, as a shape. Undefined when `id` is not what it was made of. */
  private sparkInto(i: number, id: string): Geometry | undefined {
    const melting = this.melts(i);
    if (!melting || melting.id !== id) return undefined;
    const { x, y, lift } = this.sourceNow(i, melting, this.startOf(i));
    return { x, y, lift, w: SPARK.px, h: SPARK.px, rotate: 0, opacity: 1, size: 0, radius: ROUND, value: 0, stroke: 0, turnX: 0, turnY: 0, scale: 1, fill: gradient(this.hot(i)), edge: gradient(NO_EDGE) };
  }

  /** White-hot where it is dark. On a light page nobody would see that: there it is the company's own colour. */
  private hot(i: number): string {
    return gradient(this.moments[i - 1]!.bg[0]).from[0] > LIGHT_PAGE && this.look.touch ? this.look.touch : "#ffffff";
  }

  /** The point of light itself: it comes up while the thing shrinks, and goes when what comes out of it is not a card. */
  private spark(t: number): Drawn[] {
    return this.moments.flatMap((_, i): Drawn[] => {
      const melting = this.melts(i);
      if (!melting) return [];
      const start = this.startOf(i);
      if (t < start - MELT_S || t > start + SPARK.outS) return [];
      const end = this.sparkInto(i, melting.id)!;
      const opens = this.moments[i]!.elements.some((e) => e.kind === "box" && e.from === melting.id);
      if (t >= start && opens) return [];
      const here = this.sourceNow(i, melting, Math.min(t, start));
      const p = pull((t - start + MELT_S) / MELT_S);
      const out = easeOut(t, start, start + SPARK.outS);
      const k = 1 + (SPARK.swells - 1) * out;
      const g = t < start ? blend({ ...here, stroke: 0, fill: end.fill, radius: Math.min(here.w, here.h) / 2, w: here.w * 0.8, h: here.h * 0.8 }, end, () => clamp(p)) : { ...end, w: end.w * k, h: end.h * k, radius: end.radius * k };
      const seen = ease(p, SPARK.fadesIn, 0.9) * (1 - out);
      const el: AdElement = { kind: "box", id: "spark", x: g.x, y: g.y, w: g.w, h: g.h, fill: "#ffffff", radius: g.radius };
      return [{ ...g, key: `spark:${i}`, el, since: 1, stays: 1, gone: 0, leaving: 0, pop: 1, opacity: seen, melted: 0.35 + 0.65 * out, shine: seen, z: 1e3 }];
    });
  }

  /** On its way into the point of light: smaller and smaller, and there at the start of the next moment. */
  private pulled(run: Run, g: Geometry, t: number): { g: Geometry; p: number } {
    const melting = this.melts(run.to + 1);
    if (!melting) return { g, p: 0 };
    const start = this.startOf(run.to + 1);
    const p = pull((t - start + MELT_S) / MELT_S);
    if (t < start - MELT_S) return { g, p: 0 };
    const [to, at] = [this.sparkInto(run.to + 1, melting.id)!, find(this.moments[run.to], run.id)!];
    const onIt = at.id === melting.id || this.liesOn(run.to, run.id, melting.id);
    const home = onIt ? this.sourceNow(run.to + 1, melting, t) : g;
    const k = Math.max(0.02, 1 - p * (1 - SPARK.px / Math.max(SPARK.px * 1.2, Math.min(home.w, home.h))));
    const [x, y] = onIt ? [home.x + (g.x - home.x) * k, home.y + (g.y - home.y) * k] : [mix(g.x, to.x, p), mix(g.y, to.y, p)];
    const round = at.id === melting.id;
    return { p: clamp(p), g: { ...g, x, y, w: round ? mix(g.w, SPARK.px, p) : g.w * k, h: round ? mix(g.h, SPARK.px, p) : g.h * k, size: g.size * k, scale: g.scale * k, radius: round ? mix(g.radius, ROUND, p) : g.radius * k } };
  }

  private liesOn(i: number, id: string, card: string): boolean {
    const under = cardUnder(this.moments[i]!, id);
    return !!under && (under.id === card || this.liesOn(i, under.id, card));
  }

  /** How much of a turn into something else is still to come: most in the middle of it, and none when only its place changes. */
  private turning(run: Run, t: number): number {
    const i = Math.min(run.to, this.indexAt(t));
    const el = find(this.moments[i], run.id);
    if (i <= 0 || !el || t < this.startOf(i)) return 0;
    const before = i === run.from ? sourceOf(this.moments, i, el) : find(this.moments[i - 1], run.id);
    if (!before) return 0;
    const spark = this.sparkInto(i, before.id) ?? standing(this.moments[i - 1]!, before);
    const change = Math.abs(Math.log((el.w * el.h) / Math.max(1, spark.w * spark.h))) + (i === run.from ? 0.8 : 0);
    const p = clamp(this.move(t, i, run.id));
    return clamp(change / 2.6) * (i === run.from && this.melts(i) ? (1 - p) ** 1.4 : 4 * p * (1 - p) * 0.7);
  }

  /** Where the thing is that something grows out of. When it stays, it may be on its way itself. */
  private sourceNow(i: number, source: AdElement, t: number): Geometry {
    const run = this.runs.find((r) => r.id === source.id && r.from < i && r.to >= i);
    return run ? this.geometry({ ...run, to: i }, t) : standing(this.moments[i - 1]!, source);
  }

  /** A new element on a card that is still opening goes with it. */
  private onItsCard(i: number, el: AdElement, own: Geometry, t: number): Geometry {
    const card = cardUnder(this.moments[i]!, el.id);
    if (!card || i === 0) return own;
    const run = this.runs.find((r) => r.id === card.id && r.from <= i && r.to >= i)!;
    // Only while the card gets here. Later moves are the element's own.
    const cardThen = this.geometry({ ...run, to: i }, t);
    const home = standing(this.moments[i]!, card);
    if (run.from < i || sourceOf(this.moments, i, card)) return carried(own, seenSize(card, home), seenSize(card, cardThen));
    const pop = spring(t - this.entersAt(i, card.id), SPRINGS[this.look.feel]);
    // The card may lie on another one that is still opening, so it counts from where it is now.
    return carried(own, home, shrunk(card.kind === "solid" ? home : cardThen, card.kind === "solid" ? pop : popped(pop)));
  }

  /** What is gone from moment `run.to` goes along with what took its place, or with the card it was on. */
  private goneWith(run: Run, last: Geometry, t: number): Geometry {
    const i = run.to;
    const next = this.moments[i + 1];
    const heir = next?.elements.find((e) => e.from === run.id && !find(this.moments[i], e.id)) ?? next?.elements.find((e) => e.id === run.id && e.kind !== find(this.moments[i], run.id)!.kind);
    if (heir) {
      const now = this.geometry(this.runs.find((r) => r.id === heir.id && r.from === i + 1)!, t);
      return carried(last, last, now);
    }
    const card = cardUnder(this.moments[i]!, run.id);
    const onward = card && this.runs.find((r) => r.id === card.id && r.from <= i && r.to > i);
    if (onward) return carried(last, seenSize(card, standing(this.moments[i]!, card)), seenSize(card, this.geometry(onward, t)));
    const solid = this.solidUnder(i, run.id);
    if (!solid || find(next, solid.id)) return last;
    const home = standing(this.moments[i]!, solid);
    const leaves = this.startOf(i + 1);
    return carried(last, home, shrunk(home, leftOf(easeOut(t, leaves, leaves + LEAVE_S))));
  }

  /** The press at the end of moment `i`, 0 to 1 and back. */
  press(i: number, t: number): number {
    const when = this.timed[i]!.end - LEAD_S;
    return ease(t, when - 0.13, when - 0.02) * (1 - easeOut(t, when, when + 0.3));
  }

  /** Everything that is on the stage at `t`, from back to front. */
  at(t: number): Drawn[] {
    const drawn = this.runs.flatMap((run): Drawn[] => {
      const comes = this.entersAt(run.from, run.id);
      const leaves = run.to === this.moments.length - 1 ? Infinity : this.startOf(run.to + 1);
      const el = find(this.moments[Math.max(run.from, Math.min(run.to, this.indexAt(t)))], run.id)!;
      const leaving = el.kind === "text" ? TEXT_LEAVES_S : LEAVE_S;
      const melting = this.melts(run.to + 1);
      const around = el.kind === "solid" && Math.min(el.w, el.h) * (el.scale ?? 1) > AROUND_US * 1080;
      if (t < comes || t > leaves + (around || melting ? 0 : leaving)) return [];
      const first = find(this.moments[run.from], run.id)!;
      const own = this.geometry(run, t);
      const placed = t > leaves ? this.goneWith(run, own, t) : own;
      const grown = !!sourceOf(this.moments, run.from, first);
      const pop = grown || el.kind === "text" ? 1 : spring(t - comes, SPRINGS[this.look.feel]);
      const pulled = this.pulled(run, this.idle(this.pressed(placed, run, t), run, t), t);
      const moving = pulled.g;
      const solid = el.kind === "solid" ? { parts: this.partsAt(run, t) } : {};
      const pivot = el.kind === "solid" ? undefined : this.pivotAt(run, moving, Math.min(t, leaves));
      // What is pulled in is out of sight just before the light is at its smallest.
      const gone = t > leaves ? easeOut(t, leaves, leaves + leaving) : ease(pulled.p, 0.35, 0.95);
      const text = el.kind === "text";
      const onCard = !!cardUnder(this.moments[run.from]!, run.id);
      const rise = text ? 0 : (1 - pop) * (onCard ? RISES.onCard : RISES.free);
      // A pinned line does not feel the camera, so it comes closer by itself.
      const nearer = text && el.pin ? 1 + 0.022 * Math.min(4, t - comes) : 1;
      const sway = el.kind === "solid" ? this.sway(run, Math.min(t, leaves)) : null;
      const swayed = sway ? { ...moving, x: moving.x + sway.x, y: moving.y + sway.y, turnX: moving.turnX + sway.turnX, turnY: moving.turnY + sway.turnY, rotate: moving.rotate + sway.roll } : moving;
      return [{ ...swayed, y: swayed.y + rise, size: swayed.size * nearer, ...solid, ...(pivot ? { pivot } : {}), key: `${run.id}:${run.from}`, el, since: t - comes, stays: leaves - comes, gone, leaving: Math.max(0, t - leaves), z: this.height(run, t), pop, melted: Math.max(this.turning(run, t), pulled.p) }];
    });
    return [...drawn, ...this.spark(t)].sort((a, b) => a.z - b.z);
  }

  /** The pieces of a solid, on their way from one moment to the next. */
  private partsAt(run: Run, t: number): DrawnPart[] {
    const of = (i: number) => { const el = find(this.moments[i], run.id)!; return el.kind === "solid" ? el.parts : []; };
    return Array.from({ length: run.to - run.from }, (_, k) => run.from + k + 1).reduce((now, i) => blendParts(now, of(i), this.move(t, i, run.id)), asDrawn(of(run.from)));
  }

  /** The solid a flat thing lies on in moment `i`, also when there are cards in between. */
  private solidUnder(i: number, id: string): AdElement | undefined {
    const card = cardUnder(this.moments[i]!, id);
    return !card || card.kind === "solid" ? card : this.solidUnder(i, card.id);
  }

  /** A flat thing on a solid turns with it. */
  private pivotAt(run: Run, g: Geometry, t: number): Pivot | undefined {
    const free: Pivot = { x: g.x, y: g.y, lift: g.lift, turnX: 0, turnY: 0, roll: 0 };
    const of = (i: number): Pivot => {
      const root = this.rootUnder(i, run.id);
      if (root.kind === "text") return free;
      const under = this.runs.find((r) => r.id === root.id && r.from <= i && r.to >= i)!;
      const { x, y, lift, turnX, turnY } = this.geometry({ ...under, to: Math.max(under.from, Math.min(under.to, this.indexAt(t))) }, t);
      const sway = this.sway(under, t);
      return { x: x + sway.x, y: y + sway.y, lift, turnX: turnX + sway.turnX, turnY: turnY + sway.turnY, roll: sway.roll };
    };
    const at = Array.from({ length: run.to - run.from }, (_, k) => run.from + k + 1).reduce((p, i) => {
      const [to, k] = [of(i), this.move(t, i, run.id)];
      return { x: mix(p.x, to.x, k), y: mix(p.y, to.y, k), lift: mix(p.lift, to.lift, k), turnX: mix(p.turnX, to.turnX, k), turnY: mix(p.turnY, to.turnY, k), roll: mix(p.roll, to.roll, k) };
    }, of(run.from));
    return at.turnX || at.turnY || at.roll ? at : undefined;
  }

  /** The lowest card under an element, or the element itself: whatever that does, all that lies on it does. */
  private rootUnder(i: number, id: string): AdElement {
    const card = cardUnder(this.moments[i]!, id);
    return card ? this.rootUnder(i, card.id) : find(this.moments[i], id)!;
  }

  /** What a thing does because it moves: it leans into where it goes. And it breathes, even when it is where it should be. */
  private sway(run: Run, t: number): Omit<Pivot, "lift"> {
    const d = 1 / 60;
    const now = { ...run, to: Math.max(run.from, Math.min(run.to, this.indexAt(t))) };
    const [a, b] = [this.geometry(now, t - d), this.geometry(now, t + d)];
    const [vx, vy] = [(b.x - a.x) / (2 * d), (b.y - a.y) / (2 * d)];
    const by = find(this.moments[now.to], run.id)!.idle === "float" ? FLOATS : BREATH;
    const o = run.order * 1.7;
    return {
      x: by.px * 0.6 * Math.sin(t * 1.1 + o), y: by.px * Math.sin(t * 1.5 + o * 1.3),
      turnX: soft(-vy * LEAN.turnPer, LEAN.turn) + by.turnX * Math.sin(t * 1.3 + o),
      turnY: soft(vx * LEAN.turnPer, LEAN.turn) + by.turnY * Math.sin(t * 0.95 + o),
      roll: soft(vx * LEAN.rollPer, LEAN.roll),
    };
  }

  /** Where the solids stand, and how much of a floor there is. */
  floor(t: number): { y: number; strength: number } {
    const i = this.indexAt(t);
    const [now, before] = [this.moments[i]!.floor, i > 0 ? this.moments[i - 1]!.floor : this.moments[i]!.floor];
    const p = Math.min(1, spring(t - this.startOf(i), SPRINGS.camera));
    return { y: mix(before ?? now ?? 0, now ?? before ?? 0, p), strength: mix(before === undefined ? 0 : 1, now === undefined ? 0 : 1, p) };
  }

  /** Its place from back to front. What is leaving stays right above what it was on. */
  private height(run: Run, t: number): number {
    const i = this.indexAt(t);
    const now = this.moments[i]!.elements;
    const here = now.findIndex((e) => e.id === run.id);
    if (i <= run.to || i > run.to + 1) return here;
    // What turned into something else is behind that, or it would be seen twice.
    const heir = now.findIndex((e) => e.from === run.id && !find(this.moments[run.to], e.id));
    if (heir >= 0) return heir - 0.5;
    const before = this.moments[run.to]!.elements;
    const under = before.slice(0, before.findIndex((e) => e.id === run.id)).reverse().find((e) => e.kind !== "text" && now.some((n) => n.id === e.id && n.kind === e.kind));
    return (under ? now.findIndex((n) => n.id === under.id) : -1) + 0.5;
  }

  /** What an element does by itself while it is here. */
  private idle(g: Geometry, run: Run, t: number): Geometry {
    const i = Math.max(run.from, Math.min(run.to, this.indexAt(t)));
    const el = find(this.moments[i], run.id)!;
    if (!el.idle) return g;
    // Floating is in how it sways, so that what lies on it floats along.
    if (el.idle === "float") return g;
    if (el.idle === "pulse") {
      const beat = 60 / this.look.music.bpm;
      const k = 1 + 0.07 * Math.exp(-6 * ((((t / beat) % 1) + 1) % 1));
      return { ...g, w: g.w * k, h: g.h * k, size: g.size * k, scale: g.scale * k };
    }
    if (el.kind === "solid") return { ...g, turnY: g.turnY + t * TURNTABLE };
    const card = cardUnder(this.moments[i]!, run.id) ?? el;
    const turn = t * SPIN;
    const [dx, dy] = [(g.x - card.x), (g.y - card.y)];
    return { ...g, x: card.x + dx * Math.cos(turn) - dy * Math.sin(turn), y: card.y + dx * Math.sin(turn) + dy * Math.cos(turn), rotate: g.rotate + (turn * 180) / Math.PI };
  }

  /** Whatever is on a button goes down with it. */
  private pressed(g: Geometry, run: Run, t: number): Geometry {
    const i = Math.max(run.from, Math.min(run.to, this.indexAt(t)));
    const moment = this.moments[i]!;
    const button = find(moment, moment.tap);
    const p = button ? this.press(i, t) : 0;
    if (!button || p < 0.001) return g;
    const order = (id: string) => moment.elements.findIndex((e) => e.id === id);
    const self = find(moment, run.id)!;
    if (run.id !== button.id && !(order(run.id) > order(button.id) && covers(button, self.x, self.y))) return g;
    const k = 1 - 0.07 * p;
    return { ...g, x: button.x + (g.x - button.x) * k, y: button.y + (g.y - button.y) * k, w: g.w * k, h: g.h * k, size: g.size * k, radius: g.radius * k, scale: g.scale * k };
  }

  /** The moment that is on, counting its lead. */
  indexAt(t: number): number {
    const next = this.timed.findIndex((_, i) => this.startOf(i) > t);
    return next < 0 ? this.timed.length - 1 : Math.max(0, next - 1);
  }

  /** The camera: from one moment to the next in one long move, and always coming a little closer. */
  camera(t: number): Required<AdCamera> {
    const still = { zoom: 1, x: 540, y: 960, tiltX: 0, tiltY: 0, roll: 0, focus: 0, blur: 0 };
    const target = (i: number): Required<AdCamera> => {
      const { moment, start, end } = this.timed[i]!;
      const c = { ...still, ...moment.camera };
      const u = clamp((t - start) / (end - start));
      const next = { ...c, ...this.timed[i + 1]?.moment.camera };
      const ahead = AHEAD * u * u;
      return { ...c, x: mix(c.x, next.x, ahead), y: mix(c.y, next.y, ahead), tiltX: mix(c.tiltX, next.tiltX, ahead), tiltY: mix(c.tiltY, next.tiltY, ahead), roll: mix(c.roll, next.roll, ahead), zoom: c.zoom * (1 + soft(CLOSER.perS * (Math.min(t, end) - Math.max(0, start)), CLOSER.most)) };
    };
    const upTo = this.indexAt(t);
    const from = Math.max(0, this.timed.findIndex((m, i) => i >= upTo - 6 && t - m.start < REST_S * 2));
    const at = Array.from({ length: upTo - from }, (_, k) => from + k + 1).reduce((c, i) => {
      const going = (glide: number) => flow(t - this.startOf(i), this.timed[i]!.end - this.startOf(i), SPRINGS.camera, glide);
      // Where it looks has to be there in time to read. How it is tilted may take as long as it likes.
      const [to, p, q] = [target(i), going(GLIDE.camera), going(GLIDE.travel)];
      return { zoom: mix(c.zoom, to.zoom, p), x: mix(c.x, to.x, q), y: mix(c.y, to.y, q), tiltX: mix(c.tiltX, to.tiltX, p), tiltY: mix(c.tiltY, to.tiltY, p), roll: mix(c.roll, to.roll, p), focus: mix(c.focus, to.focus, p), blur: mix(c.blur, to.blur, p) };
    }, target(from));
    const s = CAMERA_SWAY;
    return { ...at, x: at.x + s.px * Math.sin(t * 0.7), y: at.y + s.px * Math.sin(t * 0.9 + 1), tiltX: at.tiltX + s.tiltX * Math.sin(t * 1.15 + 2), tiltY: at.tiltY + s.tiltY * Math.sin(t * 0.95 - 0.6), roll: at.roll + s.roll * Math.sin(t * 0.8) };
  }

  /** Where a point of the stage is on the screen, tilt left out. */
  private onScreen(p: { x: number; y: number }, t: number): { x: number; y: number } {
    const c = this.camera(t);
    return { x: clamp(540 + (p.x - c.x) * c.zoom, 0, 1080), y: clamp(960 + (p.y - c.y) * c.zoom, 0, 1920) };
  }

  /** The background: the colours it had, the ones it is going to, and how far it is. A press opens the new ones from under the finger. */
  background(t: number): { from: AdMoment["bg"]; to: AdMoment["bg"]; p: number; origin: { x: number; y: number } | null } {
    const i = this.indexAt(t);
    const to = this.moments[i]!.bg;
    const before = this.moments[i - 1];
    if (!before || before.bg.join() === to.join()) return { from: to, to, p: 1, origin: null };
    const far = farApart(before.bg[0], to[0]);
    const middle = this.melts(i) ?? find(before, before.tap) ?? (far ? this.leading(i) : undefined);
    const start = this.startOf(i);
    return { from: before.bg, to, p: middle ? ease(t, start - 0.03, start + 0.5) : ease(t, start, start + 0.36), origin: middle ? this.onScreen(middle, start) : null };
  }

  /** What the eye is on going into moment `i`: the largest card that comes along. */
  private leading(i: number): AdElement {
    const now = this.moments[i]!;
    const before = this.moments[i - 1]!.elements;
    const things = before.filter((e) => e.kind !== "text");
    const along = things.filter((e) => now.elements.some((n) => n.id === e.id || n.from === e.id));
    return [...(along.length ? along : things)].sort((a, b) => b.w * b.h - a.w * a.h)[0] ?? before[0]!;
  }

  light(t: number): { color: Gradient; x: number; y: number; size: number; strength: number } | null {
    const i = this.indexAt(t);
    const p = spring(t - this.startOf(i), SPRINGS.camera);
    const [now, before] = [this.moments[i]!.light, this.moments[i - 1]?.light];
    const to = now ?? before;
    if (!to) return null;
    const from = before ?? to;
    return { color: mixGradient(gradient(from.color), gradient(to.color), p), x: mix(from.x, to.x, p), y: mix(from.y, to.y, p), size: mix(from.size, to.size, p), strength: mix(before ? 1 : 0, now ? 1 : 0, i === 0 ? 1 : p) };
  }

  /** What the studio light has to go with: how light the set is, and the colour that shines in from behind. */
  mood(t: number): { light: number; tint: { color: Gradient; strength: number } | null } {
    const { from, to, p } = this.background(t);
    const shade = ([a, b]: AdMoment["bg"]) => (gradient(a).from[0] + gradient(b).from[0]) / 2;
    return { light: mix(shade(from), shade(to), p), tint: this.light(t) };
  }

  /** The finger: where it is, how hard it presses, how much of it there is. */
  finger(t: number): { x: number; y: number; press: number; seen: number; ripple: number } | null {
    const i = [this.indexAt(t), this.indexAt(t) - 1].find((k) => k >= 0 && this.moments[k]!.tap && t < this.timed[k]!.end + 0.5);
    if (i === undefined) return null;
    const button = find(this.moments[i], this.moments[i]!.tap);
    if (!button) return null;
    const when = this.timed[i]!.end - LEAD_S;
    const arrive = Math.min(0.5, (this.timed[i]!.end - this.timed[i]!.start) * 0.5);
    const inn = easeOut(t, when - arrive, when - 0.12);
    // Beside the label, so that it can still be read.
    return { x: button.x + button.w * 0.36 + (1 - inn) * 170, y: button.y + (1 - inn) * 330, press: this.press(i, t), seen: inn * (1 - ease(t, when + 0.04, when + 0.2)), ripple: clamp((t - when) / 0.5) };
  }
}
