// The flat styles' camera: a window over a painted plate, {centre, zoom, roll}, in plate pixels. Every shot's camera
// ARRIVES (fast, landing with a little overshoot), keeps travelling, and may jump to a second view on a beat. Nine moves,
// each with its own shape. Thys's rule holds: nothing creeps in. A closer view is a cut on a beat or a fast move.
import { calmMove, CLOSER, GLIDE_OVER } from "./calm";
import { clamp, easeInOut, easeOut, hash, land, lerp, seg, snap } from "./geom";

export interface FlatCam { x: number; y: number; zoom: number; roll: number; /** how much wider apart the layers slide, 1 = normal */ par?: number }

/** How much the plate is painted past the 1080 x 1920 frame, on every side. */
export const BLEED = 360;
export const FRAME = { w: 1080, h: 1920 } as const;
/** How near the two painted layers are: 1 = the people. */
export const LAYERS = { back: 0.72, mid: 0.9 } as const;

export interface View { x: number; y: number; zoom: number }
/** A second view inside the same shot: from `at` seconds, reached by a cut, by whipping over or by gliding over. */
export interface Reframe { at: number; view: View; how: "cut" | "whip" | "glide"; roll: number; /** seconds a glide takes */ over?: number }
export interface FlatRig {
  /** a peaceful or steady film: see calm.ts */
  calm?: boolean;
  /** how quick that is, 1 = peaceful */
  tempo?: number;
  view: View;
  move: string;
  k: number;
  side: 1 | -1;
  /** the start and end of the shot, and its beat, seconds */
  a: number;
  b: number;
  beat: number;
  /** for tilt_reveal: what is seen first */
  first?: View | undefined;
  reframes: readonly Reframe[];
  seed: number;
  /** a person drops in at this time: the camera jolts */
  jolts: readonly number[];
}

const inside = (c: FlatCam): FlatCam => {
  const [co, si] = [Math.abs(Math.cos(c.roll)), Math.abs(Math.sin(c.roll))];
  const hw = (FRAME.w / 2 * co + FRAME.h / 2 * si) / c.zoom;
  const hh = (FRAME.w / 2 * si + FRAME.h / 2 * co) / c.zoom;
  const edge = BLEED - 12;
  return { ...c, x: clamp(c.x, hw - edge, FRAME.w + edge - hw), y: clamp(c.y, hh - edge, FRAME.h + edge - hh) };
};

/** A hand holding the camera: never quite still. Screen pixels. */
const hand = (t: number, seed: number): readonly [number, number, number] => {
  const p = (seed % 100) / 7;
  return [5 * Math.sin(t * 2.3 + p) + 3 * Math.sin(t * 5.1 + p * 2), 6 * Math.sin(t * 1.9 + p * 3) + 3 * Math.sin(t * 4.3 + p), 0.0035 * Math.sin(t * 1.7 + p)];
};
const jolt = (s: number, seed: number): readonly [number, number] => (s < 0 || s > 0.4 ? [0, 0] : [16 * Math.exp(-s * 10) * Math.sin(s * 70 + seed), 34 * Math.exp(-s * 10) * Math.cos(s * 62)]);

interface Offset { dx: number; dy: number; zoom: number; roll: number; par: number; view?: View }

/** One named move, as screen pixels away from the view, so it looks the same in a wide and in a close-up. */
function moveAt(r: FlatRig, s: number): Offset {
  const D = Math.max(0.3, r.b - r.a);
  const u = clamp(s / D);
  const { side } = r;
  const k = 0.75 + 0.5 * clamp(r.k);
  const on = side * 130 * k * (u - 0.4) * Math.min(1.6, D); // it keeps travelling after it has arrived
  const o = { dx: -on, dy: 0, zoom: 1, roll: 0, par: 1 };
  switch (r.move) {
    case "punch_in": { // wide, then a hard cut closer on the beat
      const j = s - (r.beat - r.a);
      return j < 0 ? { ...o, zoom: 0.74, dx: side * 130 * land(s, 0.5) - on } : { ...o, dx: 22 * Math.exp(-j * 9) * Math.sin(j * 60), dy: 26 * Math.exp(-j * 9) * Math.cos(j * 55), roll: -side * 0.035 };
    }
    case "pull_out": return { ...o, zoom: 1 + 0.75 * k * Math.max(-0.06, land(s, 0.6)), roll: side * 0.06 * land(s, 0.6), par: 1.3 };
    case "crane_down": return { ...o, dy: -640 * k * land(s, 0.66), roll: side * 0.05 * land(s, 0.7) };
    case "crane_up": { const out = easeInOut(seg(u, 0.55, 1)); return { ...o, dy: 520 * k * land(s, 0.62) - 190 * k * out, roll: -side * 0.03 * out }; }
    case "tilt_reveal": {
      const go = Math.min(0.75, D * 0.36);
      const j = s - go;
      if (j < 0) return { ...o, dx: -on * 2, roll: side * 0.03, ...(r.first ? { view: r.first } : { dy: -560 * k }) };
      const left = land(j, 0.42);
      return r.first ? { ...o, view: { x: lerp(r.view.x, r.first.x, left), y: lerp(r.view.y, r.first.y, left), zoom: r.view.zoom * Math.pow(r.first.zoom / r.view.zoom, left) }, roll: side * 0.03 * left } : { ...o, dy: -560 * k * left };
    }
    case "orbit": return { ...o, dx: side * 250 * k * Math.cos(Math.PI * u), roll: side * 0.04 * k * Math.cos(Math.PI * u), par: 2 };
    case "track": return { ...o, dx: -side * (430 * k * (1 - easeOut(s / Math.min(1.1, D * 0.8))) + 130 * (0.5 - u)), par: 1.5 };
    case "swoop": { const left = land(s, 0.78); return { ...o, dx: side * 520 * k * left - on, dy: -280 * k * left, roll: side * 0.2 * k * left, zoom: 1 - 0.1 * Math.max(0, left), par: 1.4 }; }
    default: return { ...o, dx: side * 360 * k * land(s, 0.56) - on, roll: side * 0.055 * land(s, 0.56), par: 1.2 }; // push: a fast slide in, then a travelling slide
  }
}

/** The camera at `t` seconds. */
export function flatCamAt(r: FlatRig, t: number): FlatCam {
  const s = t - r.a;
  const [hx, hy, hr] = hand(t, r.seed);
  const [jx, jy] = r.jolts.reduce<[number, number]>((n, at) => { const j = jolt(t - at, r.seed); return [n[0] + j[0], n[1] + j[1]]; }, [0, 0]);
  const i = r.reframes.reduce((n, q, at) => (t >= q.at ? at : n), -1);
  const base = (): FlatCam => {
    if (r.calm) {
      const m = calmMove(r, s);
      const v = m.view ?? r.view;
      return { x: v.x + m.dx / (v.zoom * m.zoom), y: v.y + m.dy / (v.zoom * m.zoom), zoom: v.zoom * m.zoom, roll: 0, par: m.par };
    }
    const m = moveAt(r, s);
    const v = m.view ?? r.view;
    const zoom = v.zoom * m.zoom;
    return { x: v.x + m.dx / zoom, y: v.y + m.dy / zoom, zoom, roll: m.roll, par: m.par };
  };
  const second = (n: number): FlatCam => {
    const q = r.reframes[n]!;
    const j = t - q.at;
    const way = (n % 2 ? r.side : -r.side) as 1 | -1;
    if (r.calm) return { x: q.view.x + (way * 34 * (r.tempo ?? 1) * (0.5 - j)) / q.view.zoom, y: q.view.y, zoom: q.view.zoom, roll: 0, par: 1.2 };
    const kick = q.how === "cut" ? land(j, 0.3) : 0;
    return { x: q.view.x + (way * (130 * kick + 110 * (0.3 - j))) / q.view.zoom, y: q.view.y + (30 * kick) / q.view.zoom, zoom: q.view.zoom, roll: q.roll * (1 + 0.6 * kick), par: 1.3 };
  };
  let cam = i < 0 ? base() : second(i);
  const q = r.reframes[i];
  if (q?.how === "whip" && t - q.at < WHIP_OVER) cam = blend(i > 0 ? second(i - 1) : base(), cam, snap((t - q.at) / WHIP_OVER));
  if (q?.how === "glide" && t - q.at < glideOver(q)) cam = blend(i > 0 ? second(i - 1) : base(), cam, easeInOut((t - q.at) / glideOver(q)));
  if (r.calm) return inside({ ...cam, x: cam.x + (hx * 0.4) / cam.zoom, y: cam.y + (hy * 0.4) / cam.zoom });
  return inside({ ...cam, x: cam.x + (hx + jx) / cam.zoom, y: cam.y + (hy + jy) / cam.zoom, roll: cam.roll + hr });
}
/** how long whipping over to a second view takes, seconds */
export const WHIP_OVER = 0.26;
const glideOver = (r: Reframe): number => r.over ?? GLIDE_OVER;
/** When, after its moment, a second view has taken over from the one before. */
export const takenOver = (r: Reframe): number => r.at + (r.how === "whip" ? WHIP_OVER / 2 : r.how === "glide" ? glideOver(r) / 2 : 0);

const blend = (p: FlatCam, c: FlatCam, k: number): FlatCam => ({ x: lerp(p.x, c.x, k), y: lerp(p.y, c.y, k), zoom: p.zoom * Math.pow(c.zoom / p.zoom, k), roll: lerp(p.roll, c.roll, k), par: lerp(p.par ?? 1, c.par ?? 1, k) });

/** A `match`: the window flies from where the last shot's camera was into this one's. */
export const glide = (prev: (t: number) => FlatCam, next: (t: number) => FlatCam, at: number, time = 0.42) => (t: number): FlatCam => {
  const c = next(t);
  return t >= at + time ? c : blend(prev(t), c, snap((t - at) / time));
};

/** A `match` in a peaceful film: the window slides over slowly, or, if the next view is closer, just cuts to it. */
export const calmGlide = (prev: (t: number) => FlatCam, next: (t: number) => FlatCam, at: number, over = GLIDE_OVER) =>
  next(at).zoom > prev(at).zoom * CLOSER ? next : (t: number): FlatCam => (t >= at + over ? next(t) : blend(prev(t), next(t), easeInOut((t - at) / over)));

/** One layer's window. `depth`: 1 = the people; less = farther away (it slides and scales less). */
export function layerCam(c: FlatCam, depth: number): FlatCam {
  if (depth === 1) return c;
  const soft = 0.3 + 0.7 * depth; // far layers stay registered behind the people: only part of a zoom is lost
  const across = clamp(1 - (1 - depth) * (c.par ?? 1), 0.1, 1);
  const up = 0.4 + 0.6 * depth; // feet must not skate up and down the floor
  return { x: lerp(FRAME.w / 2, c.x, across), y: lerp(FRAME.h / 2, c.y, up), zoom: lerp(1, c.zoom, soft), roll: c.roll };
}
/** The window that puts a plate point of a layer in the middle of the frame. */
export const aimLayer = (x: number, y: number, depth: number): { x: number; y: number } => ({ x: FRAME.w / 2 + (x - FRAME.w / 2) / depth, y: FRAME.h / 2 + (y - FRAME.h / 2) / (0.4 + 0.6 * depth) });

/** Where a plate point lands on screen. */
export function toScreen(c: FlatCam, x: number, y: number): [number, number] {
  const [qx, qy] = [(x - c.x) * c.zoom, (y - c.y) * c.zoom];
  const [co, si] = [Math.cos(c.roll), Math.sin(c.roll)];
  return [FRAME.w / 2 + qx * co - qy * si, FRAME.h / 2 + qx * si + qy * co];
}

/** A sign's line of words popping on: scale, turn and whether it is there yet. */
export function signPop(s: number, line: number, seed: number): { k: number; a: number; on: boolean } {
  const j = s - 0.12 - line * 0.16;
  if (j < 0) return { k: 0, a: 0, on: false };
  return { k: 1 + 0.9 * land(j, 0.34) + 0.02 * Math.sin(j * 5), a: (hash(seed, line) > 0.5 ? 1 : -1) * (0.16 * land(j, 0.4) + 0.012 * Math.sin(j * 3.4)), on: true };
}
