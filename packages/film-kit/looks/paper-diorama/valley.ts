// The land, and the one long shot over it. Places lie in a row from left to right; the camera swings from one to the next and never
// cuts. The seasons spread over the ground. Every frame can be drawn on its own.
import * as THREE from 'three';
import type { LookBase } from '../core/look';
import type { FilmEngine, Word } from '../types';
import { Air, type Roof } from './parts/air';
import { Birds } from './parts/birds';
import { drift, glideTime, mixView, place3, TEMPO, type CamState, type Pace, type View } from './parts/camera';
import { cardMaterial, groundMaterial, Weather } from './parts/card';
import { begun } from './parts/geom';
import { Land, Shed } from './parts/land';
import { Lens } from './parts/lens';
import { BACK, Meadow, reach } from './parts/meadow';
import { SEASONS, type SeasonId } from './parts/seasons';
import { STEP, type Path, type Station } from './parts/spot';

export type Move = 'push' | 'pull_out' | 'crane_down' | 'crane_up' | 'tilt_reveal' | 'orbit' | 'track' | 'swoop' | 'punch_in';
export interface Place {
  /** another number: other grass, other trees */
  seed?: number;
  path?: Path;
  floor?: readonly [number, number, number];
  /** the line people stand on (0.8): the grass there stays low */
  feet?: number;
  /** a lamp that burns when the season has lamps (november, night): x, y, z */
  lamp?: readonly [number, number, number];
  /** put the things in it, once. x right, y up, z towards us, metres from the middle of the place */
  build(l: Land): void;
}
export interface Shot {
  /** second of the film the camera leaves for it */
  a: number;
  /** which place, and what in it the camera looks at */
  place: number; at: readonly [number, number, number];
  /** how many metres high the picture is there: 12 a whole valley, 8 a place, 5 two people, 3.5 one person, 2.4 a thing in a hand */
  span: number;
  /** radians: from how high (0.35 low, 0.6 usual, 0.9 steep) and from which side (0.2) */
  up?: number; round?: number;
  move?: Move; /** 0 to 1: how much of the move (0.5) */ much?: number;
  /** seconds the swing into it takes, if not the usual */
  glide?: number;
}
export interface Valley {
  style: LookBase; words: readonly Word[];
  places: readonly Place[]; shots: readonly Shot[];
  /** [second, season]: from then on it is that season. It takes `over` seconds to spread (1.5) */
  seasons: readonly (readonly [number, SeasonId, number?])[];
  /** calm (usual), steady or lively: how quickly the camera goes */
  pace?: Pace;
  /** the seconds at which a few birds cross the top of the picture */
  birds?: readonly number[];
}
/** Pictures that make one frame: soft focus, soft shadows and a real shutter. */
const FULL = 28, ROUGH = 6, SOFT = 12;
/** Metres. */
const LAMP_AHEAD = 2.3;
/** How many places stay built. */
const KEEP = 5;

/** The camera of the whole film: every shot drifts, and swings into the next. */
function flight(film: Valley, spots: readonly Station[]): (t: number) => CamState {
  const { shots } = film, tempo = TEMPO[film.pace ?? 'calm'];
  const own = (i: number, t: number): View => {
    const s = shots[i], st = spots[s.place], side = s.place % 2 ? -1 : 1, end = shots[i + 1]?.a ?? s.a + 5;
    return drift(s.move ?? 'push', { x: st.x + s.at[0], y: s.at[1], z: st.z + s.at[2], span: s.span, pitch: s.up ?? 0.6, yaw: s.round ?? side * 0.2, beyond: s.span < 6 ? 0.02 : 0.08 }, t - s.a, end - s.a, s.much ?? 0.5, side, s.span < 6 ? 0.55 : 1, tempo.move);
  };
  return (t) => {
    const i = Math.max(0, begun(shots, (s) => s.a, t)), s = shots[i];
    if (!i) return place3(own(0, t));
    const stays = shots[i - 1].place === s.place, long = s.glide ?? glideTime((shots[i + 1]?.a ?? s.a + 5) - s.a, stays, tempo.glide);
    return place3(mixView(own(i - 1, t), own(i, t), (t - s.a) / long, stays));
  };
}

interface Built { land: Land; meadows: Meadow[]; used: number }

export function playValley(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, film: Valley): FilmEngine {
  const scene = new THREE.Scene(), weather = new Weather(), card = cardMaterial(weather), shed = new Shed(card, weather), air = new Air(), birds = new Birds(card);
  const lens = new Lens(canvas, Math.round(o.width * o.scale), Math.round(o.height * o.scale), scene), ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), groundMaterial(weather));
  ground.receiveShadow = true; scene.add(ground, air.group, birds.group);
  const spots = film.places.map((p, i): Station => ({ x: i * STEP, z: 0.9 * Math.sin(i * 2.1), seed: p.seed ?? i * 37 + 11, path: p.path, floor: p.floor, feet: p.feet ?? 0.8 }));
  const roofs = spots.map((s): Roof[] => (s.floor ? [[s.x - s.floor[0], s.x + s.floor[0], s.z + s.floor[1], s.z + s.floor[2]]] : []));
  const cam = flight(film, spots), built = new Map<number, Built>();
  let tick = 0;

  const drop = (i: number, b: Built): void => { scene.remove(b.land.group, ...b.meadows.map((m) => m.group)); b.land.dispose(); b.meadows.forEach((m) => m.dispose()); built.delete(i); };
  const get = (i: number): Built => {
    const old = built.get(i); if (old) { old.used = tick; return old; }
    const st = spots[i], land = new Land(shed, st), sides = [0, ...(i ? [] : [-1]), ...(i === spots.length - 1 ? [1] : [])] as (0 | -1 | 1)[];
    film.places[i].build(land);
    const meadows = sides.map((side) => { if (side) land.wilds(side); const m = new Meadow(st, weather, card, side); m.age(99); return m; }), b = { land, meadows, used: tick };
    scene.add(land.group, ...meadows.map((m) => m.group)); built.set(i, b);
    return b;
  };
  const season = (t: number): { was: SeasonId; is: SeasonId; k: number; a: number } => {
    const i = Math.max(0, begun(film.seasons, ([a]) => a, t)), [a, is, over = 1.5] = film.seasons[i];
    return { is, was: film.seasons[Math.max(0, i - 1)][1], k: i ? Math.min(1, (t - a) / over) : 1, a };
  };

  const pose = (t: number) => {
    const view = cam(t), s = season(t), [a, b] = [SEASONS[s.was], SEASONS[s.is]], k = s.k * s.k * (3 - 2 * s.k), mix = (x: number, y: number) => x + (y - x) * k;
    weather.set(s.was, s.is, s.k, [view.look[0], view.look[2]], t);
    const seen = spots.flatMap((st, i) => (Math.abs(st.x - view.look[0]) - STEP / 2 < reach(BACK) ? [i] : []));
    built.forEach((x, i) => { const on = seen.includes(i); x.land.group.visible = on; x.meadows.forEach((m) => { m.group.visible = on; }); });
    for (const i of seen) { const x = get(i); x.land.pose(t); x.meadows.forEach((m) => m.show([weather.u.uAmtA.value, weather.u.uAmtB.value])); }
    const by = spots.reduce((p, st, i) => (Math.abs(st.x - view.look[0]) < Math.abs(spots[p].x - view.look[0]) ? i : p), 0), lamp = film.places[by].lamp;
    // its light comes from a little in front of it, so that it falls on the faces too
    lens.lamp(lamp ? [spots[by].x + lamp[0] * 0.8, lamp[1] + 0.5, spots[by].z + lamp[2] + LAMP_AHEAD] : [spots[by].x, 2, spots[by].z], lamp ? weather.u.uLamp.value : 0);
    ground.position.set(view.look[0], 0, view.look[2]);
    air.pose(t, view, a.snow > 0.5 || b.snow > 0.5 ? mix(a.snow, b.snow) : 0, mix(a.litter, b.litter), seen.flatMap((i) => roofs[i]));
    birds.pose(film.birds ?? [], cam, t);
    return { view, grade: { a, b, k } };
  };
  return {
    frame(t, fps, quality) {
      tick++; lens.expose(quality > 0 ? (lens.soft ? SOFT : FULL) : ROUGH, (df) => pose(t + df / fps));
      if (built.size > KEEP + 1) [...built.entries()].filter(([, b]) => b.used < tick).sort((p, q) => p[1].used - q[1].used).slice(0, built.size - KEEP).forEach(([i, b]) => drop(i, b));
    },
    dispose() { [...built.entries()].forEach(([i, b]) => drop(i, b)); air.dispose(); birds.dispose(); shed.dispose(); ground.geometry.dispose(); lens.dispose(); },
  };
}
