// Layout: turn one ShotList shot into a concrete, drawable arrangement (pure data, no three.js, no canvas).
// This is where the engine's staging fixes live, so they hold for every shot Claude can write:
//  - people stand >= 0.5 m in front of wall boards (calendars, plaques, screens) and never inside each other;
//  - everyone is pulled back inside the set's stage; props rest on a surface when they are over one;
//  - crowd cards are never closer than 2.6 m to the camera (CROWD_MIN_CAMERA_DIST), checked against the whole camera
//    path when they are placed and again every frame for strollers;
//  - the camera is a single named move on real time with gentle easing (camera.ts).
import type { Shot } from "@lore/shared";
import { rnd } from "../engine/puppet";
import { cameraAtProgress, cameraRig } from "./camera";
import { CHARACTER_BY_ID } from "./characters";
import { CROWD_BY_ID, CROWD_MIN_CAMERA_DIST } from "./crowds";
import { FACE_BY_ID, POSE_BY_ID } from "./poses";
import { PROP_SPEC_BY_ID } from "./props";
import { SET_SPEC_BY_ID } from "./sets";
import type { CameraRig, CrowdDef, CrowdPerson, LightId, ResolvedCast, ResolvedProp, SetSpec, Surface, V3, WallBoard } from "./types";

/** Closest a person may stand to a wall board, in front of it (the engine's fix: nobody blocks the calendar). */
export const BOARD_CLEARANCE = 0.5;
const CAST_SPACING_X = 0.62;
const CAST_SPACING_Z = 0.45;
const CROWD_CAST_CLEARANCE = 1.0;
const CROWD_SPACING = 0.85;
const STROLL_SPEED = 1.1; // m/s
const CAMERA_PATH_SAMPLES = 9;
const CHEST = 1.1;

export interface ShotLayout {
  shot: Shot;
  /** position in the rendered video (0-based) */
  index: number;
  set: SetSpec;
  light: LightId;
  cast: ResolvedCast[];
  props: ResolvedProp[];
  crowdDef: CrowdDef | null;
  crowd: CrowdPerson[];
  camera: CameraRig;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const hashStr = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100003; return h; };

const need = <T,>(v: T | undefined, what: string, id: string): T => {
  if (v === undefined) throw new Error(`lantern-pro: unknown ${what} "${id}"`);
  return v;
};

/** Push x/z so a person stands >= BOARD_CLEARANCE in front of every board they would hide. Boards face +z. */
export function clearBoards(x: number, z: number, boards: WallBoard[] | undefined, halfWidth = 0.35): number {
  let zz = z;
  for (const b of boards ?? []) if (x + halfWidth > b.x[0] && x - halfWidth < b.x[1]) zz = Math.max(zz, b.z + BOARD_CLEARANCE);
  return zz;
}

const surfaceAt = (x: number, z: number, surfaces: Surface[] | undefined): Surface | undefined =>
  (surfaces ?? []).find((s) => x >= s.x[0] && x <= s.x[1] && z >= s.z[0] && z <= s.z[1]);

function placeCast(shot: Shot, set: SetSpec): ResolvedCast[] {
  const pts = shot.cast.map((c) => {
    const x = clamp(c.at[0], set.stage.x[0], set.stage.x[1]);
    const z = clamp(clearBoards(x, c.at[1], set.boards), set.stage.z[0], set.stage.z[1]);
    return { x, z };
  });
  // nobody stands inside anybody else: relax overlaps sideways, then re-clamp and re-clear
  for (let it = 0; it < 6; it++) {
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i]!, b = pts[j]!;
      const dx = b.x - a.x, dz = b.z - a.z;
      if (Math.abs(dx) < CAST_SPACING_X && Math.abs(dz) < CAST_SPACING_Z) {
        const push = (CAST_SPACING_X - Math.abs(dx)) / 2 + 0.01, dir = dx === 0 ? (i % 2 ? 1 : -1) : Math.sign(dx);
        a.x -= dir * push; b.x += dir * push;
      }
    }
    for (const p of pts) { p.x = clamp(p.x, set.stage.x[0], set.stage.x[1]); p.z = clamp(clearBoards(p.x, p.z, set.boards), set.stage.z[0], set.stage.z[1]); }
  }
  return shot.cast.map((c, slot) => {
    const p = pts[slot]!;
    const holds = c.holds ? need(PROP_SPEC_BY_ID[c.holds], "prop", c.holds) : undefined;
    return {
      char: c.char, slot,
      pose: need(POSE_BY_ID[c.pose], "pose", c.pose),
      face: need(FACE_BY_ID[c.face], "face", c.face),
      ...(holds ? { holds } : {}),
      at: [p.x, 0, p.z] as V3,
      look: need(CHARACTER_BY_ID[c.char], "character", c.char).look,
      ...(c.action ? { action: c.action } : {}),
    };
  });
}

function placeProps(shot: Shot, set: SetSpec): ResolvedProp[] {
  const xs = [set.stage.x, ...(set.surfaces ?? []).map((s) => s.x)], zs = [set.stage.z, ...(set.surfaces ?? []).map((s) => s.z)];
  const xr: [number, number] = [Math.min(...xs.map((r) => r[0])), Math.max(...xs.map((r) => r[1]))];
  const zr: [number, number] = [Math.min(...zs.map((r) => r[0])), Math.max(...zs.map((r) => r[1]))];
  return (shot.props ?? []).map((p) => {
    const def = need(PROP_SPEC_BY_ID[p.id], "prop", p.id);
    const x = clamp(p.at[0], xr[0], xr[1]), z = clamp(p.at[1], zr[0], zr[1]);
    const on = surfaceAt(x, z, set.surfaces);
    return { id: p.id, def, at: [x, on ? on.y : 0, z] as V3 };
  });
}

const cameraPath = (rig: CameraRig): V3[] =>
  Array.from({ length: CAMERA_PATH_SAMPLES }, (_, i) => cameraAtProgress(rig, i / (CAMERA_PATH_SAMPLES - 1)).pos as V3);

const dist3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Where a crowd person is at set-clock second t. Standers never move; strollers walk the stage's z range and wrap. */
export function crowdPos(p: CrowdPerson, t: number, set: SetSpec): [number, number] {
  if (p.mode === "stand") return [p.x, p.z];
  const [z0, z1] = set.stage.z, L = Math.max(1, z1 - z0), dir = p.mirror ? -1 : 1;
  const k = (((p.z - z0 + dir * STROLL_SPEED * t) % L) + L) % L;
  return [p.x, z0 + k];
}

/** The crowd people actually drawn at time t: never closer than 2.6 m to the camera, nor inside the cast. */
export function visibleCrowd(layout: ShotLayout, t: number, camPos: V3): { person: CrowdPerson; at: V3 }[] {
  const out: { person: CrowdPerson; at: V3 }[] = [];
  for (const person of layout.crowd) {
    const [x, z] = crowdPos(person, t, layout.set);
    const at: V3 = [x, 0, z];
    if (dist3([x, CHEST, z], camPos) < CROWD_MIN_CAMERA_DIST) continue;
    if (layout.cast.some((c) => Math.hypot(c.at[0] - x, c.at[2] - z) < CROWD_CAST_CLEARANCE * 0.9)) continue;
    out.push({ person, at });
  }
  return out;
}

function placeCrowd(shot: Shot, set: SetSpec, def: CrowdDef, cast: ResolvedCast[], props: ResolvedProp[], rig: CameraRig): CrowdPerson[] {
  const seed = hashStr(shot.id) + hashStr(def.id);
  const path = cameraPath(rig);
  const edge = Math.max(Math.abs(set.stage.x[0]), Math.abs(set.stage.x[1]));
  const pavement = !set.indoor && def.kind === "street";
  const out: CrowdPerson[] = [];
  for (let i = 0; i < def.count; i++) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const r = (k: number) => rnd(seed + i * 17 + attempt * 101, k);
      let x: number, z: number;
      if (pavement) {
        const side = r(1) < 0.5 ? -1 : 1;
        x = side * (edge - 0.1 - r(2) * 1.1);
        z = set.stage.z[0] + r(3) * (set.stage.z[1] - set.stage.z[0]);
      } else {
        x = set.stage.x[0] + r(1) * (set.stage.x[1] - set.stage.x[0]);
        z = set.stage.z[0] + r(3) * (set.stage.z[1] - set.stage.z[0]);
      }
      z = clamp(clearBoards(x, z, set.boards), set.stage.z[0], set.stage.z[1]);
      if (path.some((c) => dist3([x, CHEST, z], c) < CROWD_MIN_CAMERA_DIST + 0.4)) continue;
      if (cast.some((c) => Math.hypot(c.at[0] - x, c.at[2] - z) < CROWD_CAST_CLEARANCE)) continue;
      if (props.some((p) => Math.hypot(p.at[0] - x, p.at[2] - z) < 0.6 + Math.max(p.def.size[0], p.def.size[2]) / 2)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < CROWD_SPACING)) continue;
      const mirror = def.mode === "stroll" ? r(4) < 0.5 : r(4) < 0.5;
      out.push({ key: `${def.id}_${i}`, x, z, seed: Math.floor(seed + i * 13) % 997, mode: def.mode, mirror, phase: r(5) });
      break;
    }
  }
  return out;
}

export interface LayoutContext {
  /** the previous shot's layout when it is in the same part (for `match` transitions) */
  prev?: ShotLayout;
  /** the shot's position inside its part: what the camera's alternating sides follow (default: `index`) */
  partIndex?: number;
}

/** Resolve one shot. `index` is the shot's position in the rendered video; `ctx.partIndex` (its position in its part) drives the camera's alternating sides, so a shared body shot looks the same under every hook. */
export function layoutShot(shot: Shot, index: number, ctx: LayoutContext = {}): ShotLayout {
  const set = need(SET_SPEC_BY_ID[shot.set], "set", shot.set);
  const light = shot.light as LightId;
  const cast = placeCast(shot, set);
  const props = placeProps(shot, set);
  const prev = ctx.prev;
  const continueFrom = shot.transition === "match" && prev && prev.set.id === set.id ? prev.camera.b : undefined;
  const camera = cameraRig({ shot, index: ctx.partIndex ?? index, cast, props, set, ...(continueFrom ? { continueFrom } : {}) });
  const crowdDef = shot.crowd ? need(CROWD_BY_ID[shot.crowd], "crowd", shot.crowd) : null;
  const crowd = crowdDef ? placeCrowd(shot, set, crowdDef, cast, props, camera) : [];
  return { shot, index, set, light, cast, props, crowdDef, crowd, camera };
}
