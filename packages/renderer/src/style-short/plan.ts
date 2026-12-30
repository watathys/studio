// The plan for one (ShotList, hook): every shot staged in world space (who stands where, holding what, which board says
// what) with its camera on real time. Pure data, no three.js: the film draws from it and the hit map projects `viewAt`,
// so what a revision points at is what the camera saw.
import { paceFor, type HookLetter, type Pace, type ShotList } from "@lore/shared";
import { buildTimeline, type PlacedShot } from "../timeline";
import type { FrameView, ProxyObject } from "../types";
import { camAt, glideFrom, rigFor, TEMPO, type Cam } from "./camera";
import { BED, SEATED } from "../made/stage";
import { bounds } from "../flat/geom";
import type { Shape } from "../flat/shapes";
import { M } from "../made/solid";
import { EXTRAS } from "./characters";
import type { SetDef, V3 } from "./sets";
import { ARMS_OF, CROWD_BY_ID, FACE_OF, type PropDef } from "./vocab";
import { characterFor, propsFor, setsFor } from "./world";
import type { Arms, CastSpec, Face, Prop } from "./engine/cast";

export const LIGHTS = ["day", "golden", "dusk", "night"] as const;
export type Light = (typeof LIGHTS)[number];

export interface CastPlan {
  char: string;
  slot: number;
  spec: CastSpec;
  at: V3;
  arms: Arms;
  face: Face;
  prop?: Prop;
  /** a held thing drawn for this video */
  own?: readonly Shape[];
  /** asleep in the bed */
  lies?: boolean;
  /** how much lower than standing they are */
  low: number;
  /** -1..1: features turned towards the others */
  turn: number;
}
export interface PropPlan {
  id: string;
  def: PropDef;
  at: V3;
}
export interface ExtraPlan {
  spec: CastSpec;
  at: V3;
  turn: number;
}
export interface ShotPlan {
  placed: PlacedShot;
  set: SetDef;
  light: Light;
  /** seconds */
  a: number;
  b: number;
  /** a 9-frame dissolve into this shot (a change of place or light) */
  dissolve: boolean;
  cast: CastPlan[];
  props: PropPlan[];
  extras: ExtraPlan[];
  sign: string | null;
  title: string | null;
  label: string | null;
  cam: (t: number) => Cam;
}
export interface Plan {
  pace: Pace;
  fps: number;
  totalFrames: number;
  shots: ShotPlan[];
}

const ASLEEP: ReadonlySet<string> = new Set(["neutral", "happy", "deadpan", "proud"]);
const CAST_GAP = 0.65;
const MAX_SPREAD = 1.4;
const PERSON_R = 0.32;
const hashStr = (s: string) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100003;
  return h;
};
const rand = (seed: number) => {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const need = <T,>(v: T | undefined, what: string, id: string): T => {
  if (v === undefined) throw new Error(`style-short: unknown ${what} "${id}"`);
  return v;
};

/** Push a floor point out of the furniture (to the nearest edge, plus a body's width) and inside the stage. */
function freeFloor(set: SetDef, x: number, z: number): [number, number] {
  let px = clamp(x, set.stage.x[0], set.stage.x[1]);
  let pz = clamp(z, set.stage.z[0], set.stage.z[1]);
  for (const b of set.blocks) {
    const inX = px > b.x[0] - PERSON_R && px < b.x[1] + PERSON_R;
    const inZ = pz > b.z[0] - PERSON_R && pz < b.z[1] + PERSON_R;
    if (!inX || !inZ) continue;
    const exits: [number, number, number][] = [
      [Math.abs(pz - (b.z[0] - PERSON_R)), px, b.z[0] - PERSON_R],
      [Math.abs(pz - (b.z[1] + PERSON_R)), px, b.z[1] + PERSON_R],
      [Math.abs(px - (b.x[0] - PERSON_R)), b.x[0] - PERSON_R, pz],
      [Math.abs(px - (b.x[1] + PERSON_R)), b.x[1] + PERSON_R, pz],
    ];
    exits.sort((p, q) => p[0] - q[0]);
    [, px, pz] = exits[0]!;
  }
  return [px, pz];
}

const world = (set: SetDef, x: number, y: number, z: number): V3 => [set.at + x, y, z];

type Props = ReturnType<typeof propsFor>;
function placeCast(list: ShotList["shots"][number], set: SetDef, things: Props, world_: ShotList["world"]): CastPlan[] {
  const pts = list.cast.map((c) => freeFloor(set, c.at[0], c.at[1]));
  // nobody inside anybody: spread along x, keeping the order the planner gave
  const order = pts.map((_, i) => i).sort((i, j) => pts[i]![0] - pts[j]![0]);
  for (let n = 1; n < order.length; n++) {
    const p = pts[order[n - 1]!]!;
    const q = pts[order[n]!]!;
    if (Math.abs(q[1] - p[1]) < CAST_GAP && q[0] - p[0] < CAST_GAP) pts[order[n]!] = freeFloor(set, p[0] + CAST_GAP, q[1]);
  }
  // a 9:16 frame is narrow: people stand close, at most MAX_SPREAD apart (the planner thinks in landscape)
  const xs0 = pts.map((p) => p[0]);
  const spread = Math.max(...xs0) - Math.min(...xs0);
  if (pts.length > 1 && spread > MAX_SPREAD) {
    const mid = (Math.max(...xs0) + Math.min(...xs0)) / 2;
    pts.forEach((p, i) => (pts[i] = freeFloor(set, mid + ((p[0] - mid) * MAX_SPREAD) / spread, p[1])));
  }
  const cx = pts.reduce((s, p) => s + p[0], 0) / Math.max(1, pts.length);
  return list.cast.map((c, slot) => {
    const [x, z] = pts[slot]!;
    const def = need(characterFor(world_, c.char), "character", c.char);
    const lies = set.made?.people === "lie" && slot === 0;
    const thing = c.holds && !lies ? things[c.holds] : undefined;
    const hand = thing?.hand;
    const low = set.made?.people === "sit" ? SEATED : 0;
    let arms = lies ? "down" : (ARMS_OF[c.pose] ?? "down");
    if (hand && (arms === "down" || arms === "cross" || arms === "hips")) arms = "hold";
    return {
      char: c.char,
      slot,
      spec: lies ? { ...def.spec, hat: "none" } : def.spec,
      at: lies ? world(set, BED.x + BED.long / 2 - 0.3, BED.high + 0.2, BED.z - 0.08) : world(set, x, set.floorY - low, z),
      low,
      ...(lies ? { lies } : {}),
      arms,
      face: lies && ASLEEP.has(c.face) ? "sleepy" : (FACE_OF[c.face] ?? "neutral"),
      ...(hand ? { prop: hand } : {}),
      ...(hand === "own" && thing?.made ? { own: thing.made.shapes } : {}),
      turn: pts.length > 1 ? clamp((cx - x) * 0.8, -0.6, 0.6) : 0,
    };
  });
}

function placeProps(list: ShotList["shots"][number], set: SetDef, things: Props): PropPlan[] {
  return (list.props ?? []).flatMap((p) => {
    const def = things[p.id];
    if (!def || def.kind !== "placed") return [];
    const x = clamp(p.at[0], set.stage.x[0], set.stage.x[1]);
    const z = clamp(p.at[1], set.stage.z[0] - 1.2, set.stage.z[1]);
    const on = set.blocks.find((b) => x > b.x[0] && x < b.x[1] && z > b.z[0] && z < b.z[1]);
    return [{ id: p.id, def, at: world(set, x, on ? on.top : set.floorY, z) }];
  });
}

function placeExtras(list: ShotList["shots"][number], set: SetDef, cast: CastPlan[]): ExtraPlan[] {
  const crowd = list.crowd ? CROWD_BY_ID[list.crowd] : undefined;
  if (!crowd) return [];
  if (set.made) return backRow(list.id, set, cast, crowd.n);
  const r = rand(hashStr(list.id) + 11);
  const ox = set.at;
  const lead = cast[0]?.at ?? world(set, (set.stage.x[0] + set.stage.x[1]) / 2, set.floorY, (set.stage.z[0] + set.stage.z[1]) / 2);
  const taken: [number, number][] = cast.map((c) => [c.at[0] - ox, c.at[2]]);
  const out: ExtraPlan[] = [];
  for (let i = 0; i < crowd.n; i++) {
    let x: number;
    let z: number;
    if (crowd.layout === "queue") {
      x = lead[0] - ox + 0.9 + i * 0.12;
      z = lead[2] - 1.1 - i * 0.95;
    } else {
      x = lerp(set.stage.x[0], set.stage.x[1], r());
      z = lerp(set.stage.z[0], Math.min(set.stage.z[1], lead[2] - 0.8), r());
    }
    let [fx, fz] = freeFloor(set, x, z);
    for (let tries = 0; tries < 6 && taken.some(([tx, tz]) => Math.hypot(tx - fx, tz - fz) < CAST_GAP); tries++)
      [fx, fz] = freeFloor(set, fx + (r() - 0.5) * 1.6, fz - 0.4 - r() * 0.6);
    taken.push([fx, fz]);
    out.push({ spec: EXTRAS[(hashStr(list.id) + i) % EXTRAS.length]!, at: world(set, fx, set.floorY, fz), turn: (r() - 0.5) * 0.8 });
  }
  return out;
}

/** In a place drawn for one video: spread over the back of the floor, each in a gap between the people in front. */
function backRow(id: string, set: SetDef, cast: CastPlan[], n: number): ExtraPlan[] {
  const r = rand(hashStr(id) + 11);
  const front = cast.map((c) => c.at[0] - set.at);
  const spots = Array.from({ length: BACK_SPOTS }, (_, i) => lerp(-BACK_HALF, BACK_HALF, i / (BACK_SPOTS - 1))).filter((x) => front.every((f) => Math.abs(f - x) > CAST_GAP));
  const count = Math.min(n, spots.length);
  return Array.from({ length: count }, (_, i) => {
    const x = spots[Math.floor(((i + 0.5) * spots.length) / count)]!;
    return { spec: EXTRAS[(hashStr(id) + i) % EXTRAS.length]!, at: world(set, x, set.floorY, i % 2 ? -0.45 : -0.95 - r() * 0.2), turn: (r() - 0.5) * 0.8 };
  });
}
const BACK_SPOTS = 9;
const BACK_HALF = 2.3;

function lerp(a: number, b: number, k: number) {
  return a + (b - a) * k;
}

/** What the camera frames: the board for an insert of a sign, a held or placed prop for other inserts, else the cast. */
function framingOf(shot: ShotList["shots"][number], set: SetDef, cast: CastPlan[], props: PropPlan[], sign: string | null) {
  if (shot.camera.framing === "insert" && sign && set.board) {
    const [bw] = set.board.size;
    const hfov = 2 * Math.atan(Math.tan((30 * Math.PI) / 360) * (9 / 16));
    return { tgt: world(set, set.board.at[0], set.board.at[1], set.board.at[2]), facing: set.board.facing, spread: 0, fit: (bw * 0.62) / Math.tan(hfov / 2) };
  }
  if (shot.camera.framing === "insert") {
    const holder = cast.find((c) => c.prop);
    const drawn = holder?.own && bounds(holder.own.flatMap((s) => s.p));
    const reach = drawn ? (-(drawn.y0 + drawn.y1) / 2) * M : 0; // how far above the hand a drawn thing is
    if (holder) return { tgt: [holder.at[0] + (holder.own ? 0.27 : 0.15), holder.at[1] + (holder.spec.height ?? 1.6) * 0.5 + reach, holder.at[2]] as V3, facing: [0, 1] as [number, number], spread: 0 };
    const p = props[0];
    if (p) return { tgt: [p.at[0], p.at[1] + p.def.size[1] / 2, p.at[2]] as V3, facing: [0, 1] as [number, number], spread: 0 };
  }
  if (!cast.length) return { tgt: world(set, set.home[0], set.home[1], set.home[2]), facing: [0, 1] as [number, number], spread: 0 };
  const asleep = cast.find((c) => c.lies);
  if (asleep && cast.length === 1) return { tgt: world(set, BED.x - (shot.camera.framing === "wide" ? 0 : 0.35), BED.high + 0.3, BED.z), facing: [0, 1] as [number, number], spread: 0 };
  const xs = cast.map((c) => (c.lies ? c.at[0] - 1.1 : c.at[0]));
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = cast.reduce((s, c) => s + c.at[2], 0) / cast.length;
  const h = Math.max(...cast.map((c) => c.spec.height ?? 1.6));
  const y = set.floorY - (cast[0]?.low ?? 0) + h * (shot.camera.framing === "wide" ? 0.5 : 0.66);
  return { tgt: [cx, y, cz] as V3, facing: [0, 1] as [number, number], spread: Math.max(...xs) - Math.min(...xs) };
}

export function buildPlan(list: ShotList, hook: HookLetter): Plan {
  const pace = paceFor("style-short", list.pace);
  const tempo = TEMPO[pace];
  const tl = buildTimeline(list, hook);
  const fps = tl.fps;
  const shots: ShotPlan[] = [];
  const [sets, things] = [setsFor(list.world), propsFor(list.world)];
  tl.shots.forEach((placed, i) => {
    const shot = placed.shot;
    const set = need(sets[shot.set], "set", shot.set);
    const light: Light = (LIGHTS as readonly string[]).includes(shot.light) ? (shot.light as Light) : "night";
    const sign = shot.text?.find((t) => t.kind === "sign")?.words ?? null;
    // the board of a drawn place can be right behind people: a close-up of it is of the board alone
    const alone = !!set.made && !!set.board && !!sign && shot.camera.framing === "insert";
    const cast = alone ? [] : placeCast(shot, set, things, list.world);
    const props = placeProps(shot, set, things);
    const extras = alone ? [] : placeExtras(shot, set, cast);
    const text = (kind: string) => shot.text?.find((t) => t.kind === kind)?.words ?? null;
    const a = placed.a / fps;
    const b = placed.b / fps;
    const ox = set.at;
    const box = { x: [ox + set.cam.x[0], ox + set.cam.x[1]] as [number, number], y: set.cam.y, z: set.cam.z, ...(set.roof ? { roof: { x: ox, ...set.roof } } : {}) };
    const rig = rigFor(shot.camera.framing, { ...framingOf(shot, set, cast, props, sign), side: i % 2 ? -1 : 1, move: shot.camera.move, k: shot.camera.intensity, reach: tempo.move, a, b, box });
    const prev = shots[i - 1];
    const own = (t: number) => camAt(rig, t);
    const samePlace = !!prev && prev.set.id === set.id && prev.light === light;
    const cam = prev && samePlace && shot.transition === "match" && prev.placed.shot.part === shot.part ? glideFrom(prev.cam, own, a, tempo.glide) : own;
    shots.push({ placed, set, light, a, b, dissolve: !!prev && !samePlace, cast, props, extras, sign, title: text("title"), label: text("label"), cam });
  });
  return { pace, fps, totalFrames: tl.totalFrames, shots };
}

/** The shot drawn at a frame (the one whose span holds it; before the first or after the last, the nearest). */
export function shotIndexAt(plan: Plan, frame: number): number {
  const i = plan.shots.findIndex((s) => frame >= s.placed.a && frame < s.placed.b);
  if (i >= 0) return i;
  return frame < (plan.shots[0]?.placed.a ?? 0) ? 0 : plan.shots.length - 1;
}

const HALF_W = 0.42;
const HAT: Record<string, number> = { tophat: 0.3, cap: 0.08, flatcap: 0.06, beanie: 0.08, hardhat: 0.1, chef: 0.3, none: 0 };

/** Corners of each person's card and each placed prop's box, for the hit map. */
export function proxiesFor(s: ShotPlan, camPos: V3): ProxyObject[] {
  const out: ProxyObject[] = [];
  for (const c of s.cast) {
    const [x, y, z] = c.at;
    const yaw = Math.atan2(camPos[0] - x, camPos[2] - z);
    const rx = Math.cos(yaw) * HALF_W;
    const rz = -Math.sin(yaw) * HALF_W;
    const h = (c.spec.height ?? 1.6) + (HAT[c.spec.hat] ?? 0);
    if (c.lies) {
      out.push({ id: `${c.char}#${c.slot}`, name: c.char, kind: "character", slot: c.slot, points: [[x - h, y - HALF_W, z], [x, y - HALF_W, z], [x - h, y + HALF_W, z], [x, y + HALF_W, z]] });
      continue;
    }
    out.push({ id: `${c.char}#${c.slot}`, name: c.char, kind: "character", slot: c.slot, points: [[x - rx, y, z - rz], [x + rx, y, z + rz], [x - rx, y + h, z - rz], [x + rx, y + h, z + rz]] });
  }
  s.props.forEach((p, i) => {
    const [x, y, z] = p.at;
    const [w, h, d] = p.def.size;
    const pts: V3[] = [];
    for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) pts.push([x + (sx * w) / 2, y + sy * h, z + (sz * d) / 2]);
    out.push({ id: `${p.id}#${i}`, name: p.id, kind: "prop", points: pts });
  });
  return out;
}

export function viewAt(plan: Plan, frame: number): FrameView {
  const i = shotIndexAt(plan, frame);
  const s = plan.shots[i]!;
  const c = s.cam(frame / plan.fps);
  return {
    frame,
    shotId: s.placed.shot.id,
    shotIndex: s.placed.index,
    camera: { pos: c.pos, look: c.tgt, fov: c.fov, roll: c.roll },
    objects: proxiesFor(s, c.pos),
    text: (s.placed.shot.text ?? []).map((t) => ({ kind: t.kind, words: t.words })),
  };
}
