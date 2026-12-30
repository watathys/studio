// The plan for one (ShotList, hook) in paper pop-up: one long take over a paper meadow. Every place gets its own spot
// along the way; the camera glides from one to the next and never cuts inside a part (hook or body). A shot depends only
// on shots before it in its own part, because clips are rendered and cached one by one and the body is shared by all
// hooks. Pure data: stage/film.ts draws it, and the hit map projects `paperViewAt`.
import { paceFor, type HookLetter, type Shot, type ShotList, type WorldPerson } from "@lore/shared";
import type { Part } from "../flat/act";
import { nextPose } from "../flat/act";
import { clamp, hash, hashStr } from "../flat/geom";
import { CROWD_BY_ID } from "../flat/props";
import { buildTimeline, type PlacedShot } from "../timeline";
import type { FrameView, ProxyObject, ScenePlan } from "../types";
import { drift, FOV, glideTime, mixView, place3, TEMPO, type CamState, type View } from "./camera";
import { BED, SEATED } from "../made/stage";
import type { Place } from "./places";
import type { PaperProp } from "./props";
import { placesFor, propsFor, type PropsById } from "./world";
import { seasonOf, type SeasonId } from "./seasons";

/** Metres between one place and the next; a person is this tall. */
export const STEP = 6.6;
export const TALL = 1.7;
/** The hook's spots lie behind the body's, out of sight of each other. */
const HOOK_Z = -140;
const ALWAYS = -99; // stood there before the film began

/** When a thing rises and, if it does, when it starts to fold away. Seconds on the film's clock. */
export interface Standing { up: number; down: number | null }
export interface PaperCast extends Standing { /** the clothes this video gives them */ wears?: WorldPerson; /** seated at the desk, or asleep in the bed */ sits?: boolean; lies?: boolean; char: string; slot: number; x: number; z: number; /** where they were in the shot before */ x0: number; z0: number; h: number; part: Part; /** what they hold, when it was drawn for this video */ held?: PaperProp }
export interface PaperPlaced extends Standing { id: string; def: PaperProp; x: number; z: number; turn: number; seed: number }
export interface PaperExtra extends Standing { who: number; x: number; z: number; h: number; facing: -1 | 0 | 1; seed: number }
export interface Station { index: number; /** where its middle is in the world */ x: number; z: number; yaw: number; place: Place; seed: number }

export interface PaperShot {
  placed: PlacedShot;
  a: number; b: number;
  station: Station;
  /** the shot before this one in its part */
  before: PaperShot | null;
  /** true when the camera comes to a new place (or the part starts) */
  arrives: boolean;
  light: SeasonId; was: SeasonId;
  /** when the furniture starts to rise */
  built: number;
  cast: PaperCast[]; props: PaperPlaced[]; extras: PaperExtra[];
  title: string | null; label: string | null;
  /** what the board says, also while the next shot stays here */
  sign: string | null;
  /** the shot's own view, and the camera that gets there */
  own: (t: number) => View;
  cam: (t: number) => CamState;
}
export interface PaperPlan { fps: number; totalFrames: number; shots: PaperShot[] }

const need = <T,>(v: T | undefined, what: string, id: string): T => {
  if (v === undefined) throw new Error(`paper-pop-up: unknown ${what} "${id}"`);
  return v;
};
const REACH = 0.78; // floor metres a step of `at` covers
const GAP = 0.92;

/** Keep everyone apart and inside the place, in the order the planner gave. */
function spread(xs: readonly number[], [lo, hi]: readonly [number, number]): number[] {
  const order = xs.map((_, i) => i).sort((p, q) => xs[p]! - xs[q]! || p - q);
  const gap = Math.min(GAP, xs.length > 1 ? (hi - lo) / (xs.length - 1) : GAP);
  const at: number[] = [];
  order.forEach((i, n) => at.push(n ? Math.max(xs[i]!, at[n - 1]! + gap) : xs[i]!));
  const shift = clamp(0, lo - (at[0] ?? lo), hi - (at[at.length - 1] ?? hi));
  const out = [...xs];
  order.forEach((i, n) => { out[i] = clamp(at[n]! + shift, lo, hi); });
  return out;
}

function castOf(shot: Shot, placed: PlacedShot, place: Place, things: PropsById, people: readonly WorldPerson[], heights: Readonly<Record<string, number>>, t: { a: number; b: number }, before: PaperShot | null, up: number): PaperCast[] {
  const xs = spread(shot.cast.map((c) => c.at[0] * REACH), place.x);
  const mid = xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
  const dur = t.b - t.a;
  const how = place.made?.people;
  return shot.cast.map((c, slot) => {
    const lies = how === "lie" && slot === 0;
    const x = lies ? BED.x : xs[slot]!;
    const z = lies ? BED.z : place.z + clamp(c.at[1], -2, 2) * (how === "sit" || how === "behind" ? 0.06 : 0.3);
    const wears = people.find((p) => p.id === c.char);
    const holds = c.holds ? things[c.holds] : undefined;
    const seed = hashStr(`${shot.id}${c.char}${slot}`);
    const facing = xs.length > 1 ? (x < mid ? 1 : -1) : c.pose === "point" || c.pose === "present" ? (x > 0 ? -1 : 1) : 0;
    const was = before?.cast.find((p) => p.char === c.char && p.down === null);
    const part: Part = {
      calm: true, pose: c.pose, then: nextPose(c.pose, c.face), face: c.face, facing, entrance: "there", from: x < 0 ? -1 : 1, delay: 0,
      beats: dur > 1.7 ? [{ at: dur * 0.56, do: "lean_in" }] : [], h: 560, seed,
      ...(!lies && holds?.kind === "held" ? { holds: holds.id } : {}),
    };
    return { char: c.char, ...(wears ? { wears } : {}), ...(lies ? { lies } : {}), ...(how === "sit" ? { sits: true } : {}), ...(part.holds && holds?.made ? { held: holds } : {}), slot, x, z, x0: was?.x ?? x, z0: was?.z ?? z, h: TALL * need(heights[wears?.like ?? c.char], "character", c.char), part, up: was ? was.up : placed.partIndex === 0 ? ALWAYS : up + slot * 0.14, down: null };
  });
}

const BIG: ReadonlySet<string> = new Set(["cottage", "watchtower", "young_tree", "flag"]);
function propsOf(shot: Shot, place: Place, things: PropsById, cast: readonly PaperCast[], before: PaperShot | null, up: number, opens: boolean): PaperPlaced[] {
  return (shot.props ?? []).flatMap((p, i): PaperPlaced[] => {
    const def = things[p.id];
    if (!def || def.kind !== "placed") return [];
    const back = place.floor ? place.floor[1] - 1.1 : -1.9;
    let x = clamp(p.at[0] * REACH, -2.5, 2.5);
    let z = place.z + 0.1 + clamp(p.at[1], -2, 2) * 0.32;
    if (BIG.has(p.id)) {
      z = back + clamp(p.at[1], -2, 2) * 0.3;
      const road = place.id === "valley" ? place.path : undefined; // not in the middle of its path
      if (road) x = Math.min(x, road.x - Math.tan(road.turn) * z - road.w / 2 - def.size[0] * 0.5 - 0.75);
    } else if (p.id === "herd") { x = 0; z = back - 0.6; }
    else if (p.id === "fence") { x = 0; z = Math.min(z, place.z - 0.9); }
    else {
      const near = cast.find((c) => Math.abs(c.x - x) < 0.7 && Math.abs(c.z - z) < 0.6);
      if (near) x = near.x + (x >= near.x ? 0.95 : -0.95);
    }
    const seed = hashStr(`${p.id}${i}`);
    const was = before?.props.find((q) => q.id === p.id && q.down === null);
    return [{ id: p.id, def, x: was?.x ?? x, z: was?.z ?? z, turn: x > 0 ? -1 : 1, seed, up: was ? was.up : opens ? ALWAYS : up + 0.1 + i * 0.16, down: null }];
  });
}

function extrasOf(shot: Shot, place: Place, people: number, cast: readonly PaperCast[], before: PaperShot | null, up: number, opens: boolean): PaperExtra[] {
  const crowd = shot.crowd ? CROWD_BY_ID[shot.crowd] : undefined;
  if (!crowd) return [];
  const stays = before?.placed.shot.crowd === shot.crowd;
  const base = hashStr(shot.crowd!);
  const lead = cast[0]?.x ?? 0;
  const dir = lead > 0 ? -1 : 1;
  return Array.from({ length: crowd.n }, (_, i) => {
    const queue = crowd.layout === "queue";
    const x = queue ? lead + dir * (0.95 + i * 0.62) : -2.2 + ((i + 0.2 + hash(base, i) * 0.6) * 4.4) / crowd.n;
    const z = queue ? place.z - 0.25 - i * 0.2 : place.z - 1 - hash(base, i, 2) * 0.5;
    const facing = (queue ? -dir : Math.floor(hash(base, i, 3) * 3) - 1) as -1 | 0 | 1;
    return { who: (base + i) % people, x, z, h: TALL * (0.9 + 0.12 * hash(base, i, 4)), facing, seed: base + i * 7, up: stays ? before!.extras[i]!.up : opens ? ALWAYS : up + 0.2 + i * 0.1, down: null };
  });
}

/** What was here a moment ago and is not any more: it folds away as the shot starts. */
const gone = <T extends Standing>(was: readonly T[], kept: (w: T) => boolean, a: number): T[] =>
  was.filter((w) => w.down === null && !kept(w)).map((w, i) => ({ ...w, down: a + i * 0.12 }));

function aim(shot: Shot, st: Station, cast: readonly PaperCast[], props: readonly PaperPlaced[], sign: string | null): View {
  const p = st.place;
  const { framing, intensity } = shot.camera;
  const people = cast.filter((c) => c.down === null);
  const at = (x: number, y: number, z: number, span: number, pitch: number, yaw = st.yaw): View => ({ x: st.x + x, y, z: st.z + z, span, pitch, yaw, beyond: people.length ? 0.02 : 0.1 });
  const b = p.board;
  const fit = (w: number) => (w * 16) / 9;
  const mid = people.length ? people.reduce((s, c) => s + c.x, 0) / people.length : p.aim[0];
  const wide = at(p.aim[0] + (mid - p.aim[0]) * 0.4, p.aim[1], p.aim[2], p.span * (0.96 + 0.08 * intensity), 0.64);
  if (framing === "insert" && sign && b) return at(b.at[0], b.at[1] - 0.25, b.at[2], fit(b.w + 0.5), 0.36, st.yaw * 0.4);
  const holder = people.find((c) => c.part.holds);
  if (framing === "insert" && holder) return at(holder.x + (holder.part.facing || 1) * 0.16, (holder.h - (holder.sits ? SEATED : 0)) * 0.62, holder.z, 2.5, 0.42);
  const thing = props.find((q) => q.down === null);
  if (framing === "insert" && thing) return at(thing.x, thing.def.size[1] * 0.45, thing.z, Math.max(2.4, fit(thing.def.size[0] * 1.5)), 0.5);
  if (framing === "wide" || !people.length) return wide;
  const [lo, hi] = [Math.min(...people.map((c) => c.x)), Math.max(...people.map((c) => c.x))];
  const tall = Math.max(...people.map((c) => (c.lies ? 1.2 : c.h - (c.sits ? SEATED : 0))));
  const close = framing !== "medium";
  const span = Math.max(close ? 3.5 : 5, fit(hi - lo + (close ? 1.25 : 1.5)));
  return at((lo + hi) / 2, tall * (close ? 0.56 : 0.46), people[0]!.z, Math.min(span, p.span), close ? 0.5 : 0.57);
}

function station(index: number, place: Place, hook: boolean, seed: number): Station {
  const side = index % 2 ? -1 : 1;
  return { index, x: index * STEP, z: (hook ? HOOK_Z : 0) + 0.9 * Math.sin(index * 2.1), yaw: side * (place.board ? 0.12 : 0.2) * (0.7 + 0.6 * hash(seed)), place, seed };
}

export interface PaperPeople { heights: Readonly<Record<string, number>>; extras: number }

export function buildPaperPlan(people: PaperPeople, list: ShotList, hook: HookLetter): PaperPlan {
  const [places, things] = [placesFor(list.world), propsFor(list.world)];
  const tl = buildTimeline(list, hook);
  const tempo = TEMPO[paceFor("paper-pop-up", list.pace)];
  const shots: PaperShot[] = [];
  for (const placed of tl.shots) {
    const { shot } = placed;
    const place = need(places[shot.set], "set", shot.set);
    const last = shots[shots.length - 1];
    const before = last && last.placed.shot.part === shot.part ? last : null;
    const stays = !!before && before.station.place.id === place.id;
    const st = stays ? before.station : station(before ? before.station.index + 1 : 0, place, shot.part !== "body", hashStr(`${shot.id}${place.id}`));
    const [a, b] = [placed.a / tl.fps, placed.b / tl.fps];
    const here = stays ? before : null;
    const hurry = Math.min(1, (b - a) / 2);
    const opens = !before;
    const cast = castOf(shot, placed, place, things, list.world?.people ?? [], people.heights, { a, b }, here, a + (stays ? 0.1 : 0.42 * hurry));
    const props = propsOf(shot, place, things, cast, here, a + (stays ? 0.1 : 0.4 * hurry), opens);
    const extras = extrasOf(shot, place, people.extras, cast, here, a + (stays ? 0.1 : 0.4 * hurry), opens);
    const words = (kind: string) => shot.text?.find((t) => t.kind === kind)?.words ?? null;
    const sign = words("sign") ?? here?.sign ?? null;
    const light = seasonOf(shot.light);
    const view = aim(shot, st, cast, props, sign);
    const own = (t: number): View => drift(shot.camera.move, view, t - a, b - a, shot.camera.intensity, st.index % 2 ? -1 : 1, shot.cast.length ? 0.55 : 1, tempo.move);
    const T = glideTime(b - a, stays, tempo.glide);
    const cam = (t: number): CamState => place3(before ? mixView(before.own(t), own(t), (t - a) / T, stays) : own(t));
    shots.push({
      placed, a, b, station: st, before, arrives: !stays, light, was: before?.light ?? light, built: stays ? before.built : opens ? ALWAYS : a, title: words("title"), label: words("label"), sign, own, cam,
      cast: [...cast, ...gone(here?.cast ?? [], (w) => cast.some((c) => c.char === w.char), a)],
      props: [...props, ...gone(here?.props ?? [], (w) => props.some((p) => p.id === w.id), a)],
      extras: [...extras, ...gone(here?.extras ?? [], () => shot.crowd === here?.placed.shot.crowd, a)],
    });
  }
  return { fps: tl.fps, totalFrames: tl.totalFrames, shots };
}

/** The shot on screen at a frame: the one whose span holds it, else the nearest. */
export function paperShotIndexAt(plan: PaperPlan, frame: number): number {
  const i = plan.shots.findIndex((s) => frame >= s.placed.a && frame < s.placed.b);
  if (i >= 0) return i;
  return frame < (plan.shots[0]?.placed.a ?? 0) ? 0 : plan.shots.length - 1;
}

/** Seconds a person takes to their new spot when a shot goes on in the same place. */
const WALK = 0.9;
export const castSpot = (c: PaperCast, s: number): { x: number; z: number; walking: number } => {
  const k = clamp(s / WALK);
  const e = k * k * (3 - 2 * k);
  return { x: c.x0 + (c.x - c.x0) * e, z: c.z0 + (c.z - c.z0) * e, walking: Math.abs(c.x - c.x0) > 0.05 && k < 1 ? 1 : 0 };
};

export function paperViewAt(plan: PaperPlan, frame: number): FrameView {
  const s = plan.shots[paperShotIndexAt(plan, frame)]!;
  const t = frame / plan.fps;
  const cam = s.cam(t);
  const box = (x: number, z: number, w: number, h: number, d: number): [number, number, number][] =>
    [-1, 1].flatMap((i) => [0, h].flatMap((y) => [-1, 1].map((k): [number, number, number] => [s.station.x + x + (i * w) / 2, y, s.station.z + z + (k * d) / 2])));
  const objects: ProxyObject[] = [
    ...s.cast.filter((c) => c.down === null).map((c): ProxyObject => { const p = castSpot(c, t - s.a); return { id: `${c.char}#${c.slot}`, name: c.char, kind: "character", slot: c.slot, points: c.lies ? box(p.x, p.z, c.h, BED.high + 0.5, 0.6) : box(p.x, p.z, 0.8, c.h - (c.sits ? SEATED : 0), 0.3) }; }),
    ...s.props.filter((p) => p.down === null).map((p, i): ProxyObject => ({ id: `${p.id}#${i}`, name: p.id, kind: "prop", points: box(p.x, p.z, p.def.size[0], p.def.size[1], 0.3) })),
  ];
  return { frame, shotId: s.placed.shot.id, shotIndex: s.placed.index, camera: { pos: [...cam.pos], look: [...cam.look], fov: FOV, roll: 0 }, objects, text: (s.placed.shot.text ?? []).map((x) => ({ kind: x.kind, words: x.words })) };
}

export const paperScenePlan = (plan: PaperPlan, Scene: ScenePlan["Scene"]): ScenePlan => ({ fps: plan.fps, totalFrames: plan.totalFrames, viewAt: (f) => paperViewAt(plan, f), Scene });
