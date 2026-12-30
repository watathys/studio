// The camera for one shot: a framing (how far, which lens, which side) and one named move on real time. Pure math on
// [x, y, z] tuples, so the hit map can ask where the camera was without three.js. Thys's rule from the Podium short
// holds for every move: no zooms and no push-ins; a "push" is a slow arc at a steady distance.
import type { Pace, Shot } from "@lore/shared";
import type { V3 } from "./sets";

export interface Cam {
  pos: V3;
  tgt: V3;
  fov: number;
  roll: number;
}

/** How far a move goes, how much the hand shakes, how long one place melts into the next and a `match` glides, seconds, and how lively people are. */
export const TEMPO: Readonly<Record<Pace, { move: number; hand: number; dissolve: number; glide: number; life: number }>> = {
  calm: { move: 0.5, hand: 0.3, dissolve: 0.7, glide: 1.5, life: 0.6 },
  steady: { move: 0.8, hand: 0.65, dissolve: 0.45, glide: 1.1, life: 0.85 },
  lively: { move: 1, hand: 1, dissolve: 0.3, glide: 0.9, life: 1 },
};

const DEG = Math.PI / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
const ease = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(u));
const easeOut = (u: number) => 1 - Math.pow(1 - clamp01(u), 3);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/** How far back, how high and with which lens each framing starts (the new heads are big: a mid shot stays 2.6 m+ back). */
const FRAMING: Record<Shot["camera"]["framing"], { dist: number; fov: number; elev: number; yaw: number }> = {
  wide: { dist: 7.2, fov: 40, elev: 11, yaw: 12 },
  medium: { dist: 3.7, fov: 34, elev: 5, yaw: 16 },
  close: { dist: 2.7, fov: 30, elev: 2, yaw: 18 },
  insert: { dist: 1.7, fov: 30, elev: 12, yaw: 8 },
};

export interface Rig {
  /** what it frames, world */
  tgt: V3;
  /** the way the camera looks back from the target (a unit vector on the floor, before the side's yaw) */
  facing: [number, number];
  dist: number;
  fov: number;
  elev: number;
  /** +1 or -1: which side of the subject this shot is filmed from */
  side: number;
  yaw: number;
  move: string;
  k: number;
  /** how far the move goes, 1 = the whole way; less in a quiet video */
  reach?: number;
  /** the shot's start and end, seconds */
  a: number;
  b: number;
  /** the camera's box, world; under a pitched roof, its ridge (world x, height) and slope */
  box: { x: [number, number]; y: [number, number]; z: [number, number]; roof?: { x: number; ridge: number; slope: number } };
}

const ROOF_MARGIN = 0.3;

const MAX_FOV = 50;
const SIDE_ROOM = 0.5; // metres of frame kept either side of the outermost people
const halfH = (fov: number) => Math.atan(Math.tan((fov * DEG) / 2) * (9 / 16));

/** A framing round a subject. Two or more people must fit the narrow 9:16 frame: the lens widens first (to 50 degrees),
 *  then the camera backs off. A board insert (`fit`) is shot level, so lamps and beams stay out of the way. */
export function rigFor(framing: Shot["camera"]["framing"], o: Omit<Rig, "dist" | "fov" | "elev" | "yaw"> & { spread: number; fit?: number }): Rig {
  const f = FRAMING[framing];
  if (o.fit !== undefined) return { ...o, dist: o.fit, fov: f.fov, elev: 2, yaw: f.yaw };
  let fov = f.fov;
  let dist = f.dist;
  if (o.spread > 0) {
    const half = o.spread / 2 + SIDE_ROOM;
    while (fov < MAX_FOV && half / Math.tan(halfH(fov)) > dist) fov += 2;
    dist = Math.max(dist, half / Math.tan(halfH(fov)));
  }
  return { ...o, dist, fov, elev: f.elev, yaw: f.yaw };
}

/** The camera at t seconds. */
export function camAt(r: Rig, t: number): Cam {
  const u = ease((t - r.a) / Math.max(0.1, r.b - r.a));
  const k = clamp01(r.k);
  const m = r.reach ?? 1;
  let yaw = r.side * r.yaw;
  let dist = r.dist;
  let lift = 0;
  let side = 0;
  let roll = 0;
  let tgt: V3 = [...r.tgt];
  switch (r.move) {
    case "push":
      yaw += r.side * m * (6 + 8 * k) * u;
      break;
    case "punch_in": {
      const settle = easeOut((t - r.a) / 0.45);
      side = -r.side * (m < 1 ? 0.4 * m : 1) * (0.25 + 0.4 * k) * (1 - settle);
      break;
    }
    case "pull_out":
      dist *= 1 + m * (0.25 + 0.5 * k) * u;
      lift = m * 0.5 * k * u;
      break;
    case "crane_down":
      lift = m * (1.2 + 2.5 * k) * (1 - u);
      break;
    case "crane_up":
      lift = m * (1.2 + 2.5 * k) * u;
      dist *= 1 + m * 0.3 * k * u;
      break;
    case "tilt_reveal":
      tgt = [tgt[0], tgt[1] + m * (1.5 + 2.5 * k) * (1 - u), tgt[2]];
      break;
    case "orbit":
      yaw += r.side * m * (15 + 30 * k) * (u - 0.5);
      break;
    case "track":
      side = r.side * m * (0.6 + 1.6 * k) * (u - 0.5);
      break;
    case "swoop":
      yaw += r.side * m * (20 + 25 * k) * (1 - u);
      roll = m < 0.7 ? 0 : r.side * m * 0.05 * (1 - u);
      lift = m * 0.6 * (1 - u);
      break;
    default:
      yaw += r.side * m * 6 * u;
  }
  const a0 = Math.atan2(r.facing[0], r.facing[1]) + yaw * DEG;
  const fx = Math.sin(a0);
  const fz = Math.cos(a0);
  const flat = dist * Math.cos(r.elev * DEG);
  let pos: V3 = [tgt[0] + fx * flat, tgt[1] + dist * Math.sin(r.elev * DEG) + lift, tgt[2] + fz * flat];
  // a sideways slide moves the target with the camera (a track, the punch's settle)
  if (side) {
    const rx = fz;
    const rz = -fx;
    pos = [pos[0] + rx * side, pos[1], pos[2] + rz * side];
    tgt = [tgt[0] + rx * side, tgt[1], tgt[2] + rz * side];
  }
  pos = [clamp(pos[0], r.box.x[0], r.box.x[1]), clamp(pos[1], r.box.y[0], r.box.y[1]), clamp(pos[2], r.box.z[0], r.box.z[1])];
  const roof = r.box.roof;
  if (roof) pos[1] = Math.max(r.box.y[0], Math.min(pos[1], roof.ridge - roof.slope * Math.abs(pos[0] - roof.x) - ROOF_MARGIN));
  return { pos, tgt, fov: r.fov, roll };
}

/** A `match` cut: the camera glides from where the last shot's camera was into this shot's over `blend` seconds. */
export function glideFrom(prev: (t: number) => Cam, next: (t: number) => Cam, at: number, blend = 0.9) {
  return (t: number): Cam => {
    const c = next(t);
    if (t >= at + blend) return c;
    const p = prev(t);
    const k = ease((t - at) / blend);
    return { pos: lerp3(p.pos, c.pos, k), tgt: lerp3(p.tgt, c.tgt, k), fov: lerp(p.fov, c.fov, k), roll: lerp(p.roll, c.roll, k) };
  };
}
