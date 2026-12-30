// The plan for one (ShotList, hook) in a flat style: who stands where on the plate, at what size, holding what, and the
// camera over it. Pure data: the drawers draw from it and the hit map projects `flatViewAt`, so a tap on the preview
// points at what was on screen. A style gives its sets and the heights of its people; everything else is shared.
import { paceFor, paceOf, type HookLetter, type Pace, type Shot, type ShotList, type WorldPerson } from "@lore/shared";
import { buildTimeline, captionsFor, type PlacedShot } from "../timeline";
import type { FrameView, ProxyObject, ScenePlan } from "../types";
import { actAt, type Part, type Reach } from "./act";
import { CALM_CLOSE, GLIDE_OVER, TEMPO } from "./calm";
import { aimLayer, calmGlide, flatCamAt, FRAME, glide, LAYERS, takenOver, toScreen, type FlatCam, type View } from "./camera";
import { Director, wholeSign } from "./direct";
import { clamp, hashStr, rng } from "./geom";
import { CROWD_BY_ID, type FlatProp } from "./props";
import type { FlatSet } from "./sets";
import type { Transition, TransKind } from "./transitions";
import { propsOf, placesOf, type PropsById } from "./world";

export const LIGHTS = ["day", "golden", "dusk", "night"] as const;
export type Light = (typeof LIGHTS)[number];

export interface FlatStyle<S extends FlatSet = FlatSet> {
  slug: string;
  sets: Readonly<Record<string, S>>;
  /** character id -> height, 1 = an adult */
  heights: Readonly<Record<string, number>>;
  /** how many different background people it can draw */
  extras: number;
  /** an adult's height in a wide shot, pixels */
  personPx: number;
  /** how much farther out and higher its people hold things than the shared rig says, of 560 */
  hold?: readonly [number, number];
  /** for people who are not built like the shared rig */
  reach?: Reach;
  /** for a style that wants fewer ways to change place than the others when a video is not lively */
  softChanges?: readonly (TransKind | "cut")[];
}

export interface FlatCast {
  char: string;
  slot: number;
  /** feet, plate pixels */
  x: number;
  y: number;
  /** height, plate pixels */
  h: number;
  pose: string;
  face: string;
  holds?: string;
  /** ... as it is drawn */
  thing?: FlatProp;
  /** somebody dressed for this video: whose looks they have, and their clothes */
  wears?: WorldPerson;
  /** which way they look: 1 right, -1 left, 0 at us */
  facing: -1 | 0 | 1;
  /** in bed: `x`, `y` are where the feet would be if they stood up with their head on the pillow */
  lies?: boolean;
  /** how they act through the shot; see act.ts */
  part: Part;
}
export interface FlatPlaced { id: string; def: FlatProp; x: number; y: number; k: number }
export interface FlatExtra { who: number; x: number; y: number; h: number; facing: -1 | 0 | 1; seed: number; strolls: boolean }

export interface FlatShot<S extends FlatSet = FlatSet> {
  placed: PlacedShot;
  set: S;
  light: Light;
  /** seconds */
  a: number;
  b: number;
  /** how this shot arrives: the first, a plain cut, flying over inside the same place, or through `trans` */
  enter: "first" | "cut" | "match" | "trans";
  trans: Transition | null;
  /** whether the sign's words are on it at `t` seconds: not in a view that would cut them in half */
  signShown(t: number): boolean;
  cast: FlatCast[];
  props: FlatPlaced[];
  extras: FlatExtra[];
  title: string | null;
  label: string | null;
  sign: string | null;
  seed: number;
  cam: (t: number) => FlatCam;
}
export interface FlatPlan<S extends FlatSet = FlatSet> { pace: Pace; /** a lively style telling a softer topic: its own effects take it easy too */ tamed: boolean; fps: number; totalFrames: number; shots: FlatShot<S>[] }

/** Props are drawn for a person of this height. */
export const PROP_UNIT = 560;
const METRE = 210; // floor metres to plate pixels, sideways: a 9:16 frame is narrow, so people stand close
const GAP = 290;
const DEPTH = 22;
export const HEAD_AT = 0.895; // the middle of a head, as a share of the height
const ON_DESK = 0.8; // things on a desk are smaller than things on the floor

const need = <T,>(v: T | undefined, style: string, what: string, id: string): T => {
  if (v === undefined) throw new Error(`${style}: unknown ${what} "${id}"`);
  return v;
};

/** Keep everyone at least GAP (or what the set asks) apart and the group inside the set, in the order the planner gave. */
function spread(xs: readonly number[], set: FlatSet): number[] {
  const order = xs.map((_, i) => i).sort((p, q) => xs[p]! - xs[q]! || p - q);
  const at = order.map((i) => xs[i]!);
  for (let n = 1; n < at.length; n++) at[n] = Math.max(at[n]!, at[n - 1]! + (set.apart ?? GAP));
  const [lo, hi] = set.x;
  const width = at.length ? at[at.length - 1]! - at[0]! : 0;
  const squeeze = width > hi - lo ? (hi - lo) / width : 1;
  const first = at[0] ?? 0;
  const fit = at.map((x) => first + (x - first) * squeeze);
  const shift = clamp(0, lo - (fit[0] ?? lo), hi - (fit[fit.length - 1] ?? hi));
  const out = [...xs];
  order.forEach((i, n) => (out[i] = fit[n]! + shift));
  return out;
}

type Placed = Omit<FlatCast, "part">;
function placeCast(style: FlatStyle, shot: Shot, set: FlatSet, things: PropsById, people: readonly WorldPerson[]): Placed[] {
  const xs = spread(shot.cast.map((c) => FRAME.w / 2 + c.at[0] * METRE), set);
  const mid = xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
  return shot.cast.map((c, slot) => {
    const x = xs[slot]!;
    const z = clamp(c.at[1], -2, 2);
    const wears = people.find((p) => p.id === c.char);
    const dressed = wears ? { wears } : {};
    const h = style.personPx * need(style.heights[wears?.like ?? c.char], style.slug, "character", c.char) * (1 + z * 0.02);
    const facing = xs.length > 1 ? (x < mid ? 1 : -1) : c.pose === "point" || c.pose === "present" || c.pose === "open" ? (x > FRAME.w / 2 ? -1 : 1) : 0;
    if (set.head && slot === 0) {
      const tall = set.head.h ?? h;
      return { char: c.char, ...dressed, slot, x: set.head.x, y: set.head.y + tall * HEAD_AT, h: tall, pose: "rest", face: c.face, facing: 0, ...(set.posture === "lie" ? { lies: true } : {}) };
    }
    const thing = c.holds ? things[c.holds] : undefined;
    return { char: c.char, ...dressed, slot, x, y: set.feetY + z * DEPTH, h, pose: c.pose, face: c.face, facing, ...(thing?.kind === "held" ? { holds: thing.id, thing } : {}) };
  });
}

function placeProps(style: FlatStyle, shot: Shot, set: FlatSet, cast: Placed[], things: PropsById): FlatPlaced[] {
  return (shot.props ?? []).flatMap((p) => {
    const def = things[p.id];
    if (!def || def.kind !== "placed") return [];
    const k = (style.personPx / PROP_UNIT) * (set.surface ? ON_DESK : 1);
    let x = clamp(FRAME.w / 2 + p.at[0] * METRE, 130, 950);
    const near = cast.find((c) => Math.abs(c.x - x) < 190);
    if (near) x = clamp(near.x + (x >= near.x ? 215 : -215), 110, 970);
    return [{ id: p.id, def, x, y: set.surface ?? set.feetY + 12 + clamp(p.at[1], -2, 2) * DEPTH, k }];
  });
}

function placeExtras(style: FlatStyle, shot: Shot, set: FlatSet, cast: Placed[]): FlatExtra[] {
  const crowd = shot.crowd ? CROWD_BY_ID[shot.crowd] : undefined;
  if (!crowd) return [];
  const r = rng(hashStr(shot.id) + 11);
  const lead = cast[0]?.x ?? FRAME.w / 2;
  const dir = lead > FRAME.w / 2 ? -1 : 1;
  return Array.from({ length: crowd.n }, (_, i) => {
    const x = crowd.layout === "queue" ? lead + dir * (230 + i * 170) : 40 + ((i + 0.2 + r() * 0.6) * 1000) / crowd.n;
    const back = crowd.layout === "queue" ? 0.9 : 0.8 + r() * 0.1;
    const seed = hashStr(shot.id) + i * 7;
    const strolls = crowd.layout === "scatter" && r() > 0.5;
    return { seed, strolls, who: (hashStr(shot.id) + i) % style.extras, x, y: set.feetY - 40 - (1 - back) * 120, h: style.personPx * back * (0.94 + r() * 0.1), facing: crowd.layout === "queue" ? (dir > 0 ? -1 : 1) as -1 | 1 : strolls ? (x > 540 ? -1 : 1) as -1 | 1 : ((Math.floor(r() * 3) - 1) as -1 | 0 | 1) };
  }).sort((p, q) => p.y - q.y);
}

const ROOM = 300; // pixels of plate kept round the outermost people

const WIDE = 1.16;
const fitted = (width: number, most: number) => clamp(FRAME.w / width, 1, most);

/** The window that fills the frame with a set's board. */
export function boardView(set: FlatSet, width = 130): View | null {
  const b = set.board;
  if (!b) return null;
  const depth = LAYERS[b.layer];
  const zoom = fitted(b.w + width, 2.2);
  const at = aimLayer(b.x + b.w / 2, b.y + b.h / 2 + 60 / zoom, depth);
  return { ...at, zoom: 1 + (zoom - 1) / (0.3 + 0.7 * depth) };
}

/** The window on a group of people: heads a little above the middle, faces clear of the captions. */
export function peopleView(cast: readonly Placed[], size: "close" | "medium" | "wide"): View {
  const xs = cast.map((c) => c.x);
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
  const x = (lo + hi) / 2;
  if (size === "wide") return { x: 540 + (x - 540) * 0.4, y: 960, zoom: WIDE };
  const tall = Math.max(...cast.map((c) => c.h));
  const feet = cast.reduce((s, c) => s + c.y, 0) / cast.length;
  const close = size === "close";
  const zoom = Math.min(fitted(hi - lo + ROOM + 60, 9), close ? 2.8 : 1.6);
  return { x, y: feet - tall * (close ? 0.8 : 0.62) + 130 / zoom, zoom };
}

/** What the window looks at, and how close. */
function aim(shot: Shot, set: FlatSet, cast: readonly Placed[], props: FlatPlaced[], sign: string | null): View {
  const framing = shot.camera.framing;
  if (framing === "insert" && sign && set.board) return boardView(set, 110)!;
  if (framing === "insert") {
    const holder = cast.find((c) => c.holds);
    if (holder) return { x: holder.x + holder.facing * holder.h * 0.1, y: holder.y - holder.h * 0.6, zoom: 3 };
    const p = props[0];
    if (p) return { x: p.x, y: p.y - (p.def.size[1] * p.k) / 2, zoom: fitted(p.def.size[0] * p.k * 2, 2.6) };
  }
  if (set.head && cast.length && !(sign && framing === "wide")) {
    const { x, y } = set.head;
    return framing === "close" || framing === "insert" ? { x: set.posture === "lie" ? x + 90 : x, y: y + 60, zoom: 1.75 } : framing === "medium" ? { x: 540, y: y + 60, zoom: 1.3 } : { x: 540, y: 960, zoom: WIDE };
  }
  if (!cast.length) return (framing !== "wide" && boardView(set, 320)) || { x: 540, y: 960, zoom: framing === "wide" ? WIDE : 1.3 };
  if (framing !== "wide") return peopleView(cast, framing === "insert" ? "close" : framing);
  const wide = peopleView(cast, "wide");
  const b = sign ? set.board : undefined;
  if (!b) return wide;
  // a sign that must be read: fit it and the people in one window
  const [lo, hi] = [Math.min(b.x - 40, ...cast.map((c) => c.x - 130)), Math.max(b.x + b.w + 40, ...cast.map((c) => c.x + 130))];
  return { x: (lo + hi) / 2, y: 940, zoom: fitted(hi - lo, 1.35) };
}

/** A peaceful film keeps its distance, and keeps what somebody holds in the picture while it drifts. */
function calmView(v: View, cast: readonly Placed[]): View {
  const only = cast.length === 1 ? cast[0]! : undefined;
  const aside = only?.holds && v.zoom > 1.4 ? (only.facing || 1) * only.h * 0.1 : 0;
  return cast.length ? { ...v, x: v.x + aside, zoom: Math.min(v.zoom, CALM_CLOSE) } : v;
}

/** Somebody at a desk or in bed is there already, and does not get up. */
const settled = (p: Part, still: boolean): Part => ({
  ...p, entrance: "there", delay: 0, beats: still ? [] : p.beats.filter((b) => b.do !== "step" && b.do !== "hop"), ...(still ? { pose: "rest", then: "rest" } : {}),
});

export function buildFlatPlan<S extends FlatSet>(style: FlatStyle<S>, list: ShotList, hook: HookLetter): FlatPlan<S> {
  const pace = paceFor(style.slug, list.pace);
  const calm = pace !== "lively"; // steady moves as softly as calm, only quicker
  const tl = buildTimeline(list, hook);
  const words = captionsFor(list, hook).map((w) => w.s);
  const director = new Director(hashStr(`${list.shots[0]?.id ?? ""}${hook}${style.slug}`), style.hold, style.reach, pace, style.softChanges);
  const things = propsOf(list.world);
  // a place made for this video has nothing a style adds to its own sets, so it is drawn as any shared place
  const sets: Readonly<Record<string, S>> = { ...style.sets, ...(placesOf(list.world) as Readonly<Record<string, S>>) };
  const shots: FlatShot<S>[] = [];
  for (const placed of tl.shots) {
    const shot = placed.shot;
    const set = need(sets[shot.set], style.slug, "set", shot.set);
    const light: Light = (LIGHTS as readonly string[]).includes(shot.light) ? (shot.light as Light) : "day";
    const stood = placeCast(style, shot, set, things, list.world?.people ?? []);
    const props = placeProps(style, shot, set, stood, things);
    const text = (kind: string) => shot.text?.find((t) => t.kind === kind)?.words ?? null;
    const sign = text("sign");
    const [a, b] = [placed.a / tl.fps, placed.b / tl.fps];
    const prev = shots[shots.length - 1];
    const samePart = prev?.placed.shot.part === shot.part;
    const samePlace = !!prev && prev.set.id === set.id && prev.light === light;
    const match = !!prev && samePart && samePlace && shot.transition === "match";
    const asked = aim(shot, set, stood, props, sign);
    // a peaceful film never cuts a sign in half: if the words do not fit the framing, it stands back until they do
    const aimed = calm && sign && !wholeSign(set, asked) ? aim({ ...shot, camera: { ...shot.camera, framing: "wide" } }, set, stood, props, sign) : asked;
    const view = calm ? calmView(aimed, stood) : aimed;
    const trans = prev && !samePlace ? director.transition(prev, shot.transition === "whip", a, tl.fps, b - a) : null;
    const d = director.stage({ shot, hard: !trans, set, cast: stood, sign, view, a, b, words, prev: prev ?? null, kept: match || samePlace });
    const own = (t: number) => flatCamAt(d.rig, t);
    const cam = !match ? own : calm ? calmGlide(prev!.cam, own, a, GLIDE_OVER / TEMPO[pace]) : glide(prev!.cam, own, a);
    const cropped = d.rig.reframes.map((r) => !wholeSign(set, r.view));
    const signShown = (t: number): boolean => !cropped[d.rig.reframes.reduce((n, r, i) => (t >= takenOver(r) ? i : n), -1)];
    shots.push({
      signShown,
      placed, set, light, a, b, enter: !prev ? "first" : match ? "match" : trans ? "trans" : "cut", trans,
      cast: stood.map((c, i) => ({ ...c, part: set.posture ? settled(d.parts[i]!, !!set.head && i === 0) : d.parts[i]! })), props, extras: placeExtras(style, shot, set, stood), title: text("title"), label: text("label"), sign,
      seed: hashStr(shot.id), cam,
    });
  }
  return { pace, tamed: calm && paceOf(style.slug) === "lively", fps: tl.fps, totalFrames: tl.totalFrames, shots };
}

/** The shot drawn at a frame: the one whose span holds it, else the nearest. */
export function flatShotIndexAt(plan: FlatPlan, frame: number): number {
  const i = plan.shots.findIndex((s) => frame >= s.placed.a && frame < s.placed.b);
  if (i >= 0) return i;
  return frame < (plan.shots[0]?.placed.a ?? 0) ? 0 : plan.shots.length - 1;
}

/** A person's box on the plate, `s` seconds into the shot. */
export const castBox = (c: FlatCast, s: number) => {
  if (c.lies) return { x: c.x - c.h * 0.13, y: c.y - c.h * 1.02, w: c.h * 1.05, h: c.h * 0.36 };
  const a = actAt(c.part, s);
  return { x: c.x + a.dx - c.h * 0.19, y: c.y + a.dy - c.h * 1.02, w: c.h * 0.38, h: c.h * 1.04 };
};

// The hit map projects world points through a perspective camera. A flat picture needs none, so this one looks straight
// at the z = 0 plane from where one unit is one pixel, and the proxies are already in screen pixels (y pointing up).
const FOV = 30;
const FLAT_CAMERA = { pos: [FRAME.w / 2, -FRAME.h / 2, FRAME.h / 2 / Math.tan((FOV * Math.PI) / 360)], look: [FRAME.w / 2, -FRAME.h / 2, 0], fov: FOV, roll: 0 } satisfies FrameView["camera"];

export function flatViewAt(plan: FlatPlan, frame: number): FrameView {
  const s = plan.shots[flatShotIndexAt(plan, frame)]!;
  const cam = s.cam(frame / plan.fps);
  const corners = (b: { x: number; y: number; w: number; h: number }, z: number) =>
    ([[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]] as const).map(([x, y]): [number, number, number] => {
      const [sx, sy] = toScreen(cam, x, y);
      return [sx, -sy, z];
    });
  const objects: ProxyObject[] = [
    ...s.cast.map((c): ProxyObject => ({ id: `${c.char}#${c.slot}`, name: c.char, kind: "character", slot: c.slot, points: corners(castBox(c, frame / plan.fps - s.a), 0.5) })),
    ...s.props.map((p, i): ProxyObject => ({ id: `${p.id}#${i}`, name: p.id, kind: "prop", points: corners({ x: p.x - (p.def.size[0] * p.k) / 2, y: p.y - p.def.size[1] * p.k, w: p.def.size[0] * p.k, h: p.def.size[1] * p.k }, 0) })),
  ];
  return { frame, shotId: s.placed.shot.id, shotIndex: s.placed.index, camera: FLAT_CAMERA, objects, text: (s.placed.shot.text ?? []).map((t) => ({ kind: t.kind, words: t.words })) };
}

const NoScene = (() => null) as unknown as ScenePlan["Scene"];
/** The plan as the pack contract wants it. The flat styles draw on their own canvas, so there is no three.js scene. */
export const flatScenePlan = (plan: FlatPlan): ScenePlan => ({ fps: plan.fps, totalFrames: plan.totalFrames, viewAt: (f) => flatViewAt(plan, f), Scene: NoScene });
