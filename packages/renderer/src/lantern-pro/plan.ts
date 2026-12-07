// The plan for one (ShotList, hook): the timeline, the layout of every shot, and a pure per-frame view
// (which shot, where the camera is, where the named objects are). The Scene draws from `stateAt`; the hit map
// projects `viewAt`. Both read the same numbers, so what revisions point at is what the camera sees.
import type { HookLetter, ShotList } from "@lore/shared";
import { whipAt, yawCam, type Cam } from "../engine/moves";
import { buildTimeline, type PlacedShot, type Timeline } from "../timeline";
import type { FrameView, ProxyObject, ScenePlan } from "../types";
import { cameraAtProgress } from "./camera";
import { CHARACTER_BY_ID } from "./characters";
import { layoutShot, type ShotLayout } from "./layout";
import type { ResolvedCast, ResolvedProp, V3 } from "./types";

export interface Plan {
  timeline: Timeline;
  layouts: ShotLayout[];
  /** frames where a whip-pan transition cuts in, with its direction */
  whips: { at: number; dir: 1 | -1 }[];
}

/** Build the plan: lay out every shot in rendered order, chaining `match` cuts within a part. */
export function buildPlan(list: ShotList, hook: HookLetter): Plan {
  const timeline = buildTimeline(list, hook);
  const layouts: ShotLayout[] = [];
  const whips: Plan["whips"] = [];
  timeline.shots.forEach((p, i) => {
    const prevPlaced = timeline.shots[i - 1];
    const samePart = !!prevPlaced && prevPlaced.shot.part === p.shot.part;
    const prev = samePart ? layouts[i - 1] : undefined;
    layouts.push(layoutShot(p.shot, p.index, { partIndex: p.partIndex, ...(prev ? { prev } : {}) }));
    if (samePart && p.shot.transition === "whip") whips.push({ at: p.a, dir: p.partIndex % 2 ? 1 : -1 });
  });
  return { timeline, layouts, whips };
}

export interface FrameState {
  frame: number;
  placed: PlacedShot;
  layout: ShotLayout;
  /** progress through the shot 0..1 on real time */
  u: number;
  /** seconds since the shot started: the acting clock */
  t: number;
  camera: Cam;
  /** whip yaw change since the previous frame (deg), for the motion blur */
  whipSpeed: number;
}

const whipYaw = (plan: Plan, f: number) => plan.whips.reduce((s, w) => s + whipAt(f, w.at, w.dir), 0);

export function stateAt(plan: Plan, frame: number): FrameState {
  const tl = plan.timeline;
  let i = tl.shots.findIndex((s) => frame >= s.a && frame < s.b);
  if (i < 0) i = frame < (tl.shots[0]?.a ?? 0) ? 0 : tl.shots.length - 1;
  const placed = tl.shots[i]!;
  const layout = plan.layouts[i]!;
  const u = Math.max(0, Math.min(1, (frame - placed.a) / Math.max(1, placed.b - placed.a)));
  const t = Math.max(0, (frame - placed.a) / tl.fps);
  const yaw = whipYaw(plan, frame);
  const camera = yawCam(cameraAtProgress(layout.camera, u), yaw);
  return { frame, placed, layout, u, t, camera, whipSpeed: yaw - whipYaw(plan, frame - 1) };
}

// ---------------- proxies (what the hit map projects) ----------------
const BUILD_TOP: Record<string, number> = { adult: 1.88, slim: 1.87, stout: 1.86, kid: 1.75 };
const HAT_TOP: Record<string, number> = { chef: 0.26, tophat: 0.24, santa: 0.2, police: 0.1, cowboy: 0.12, helmet: 0.1, cap: 0.08, beret: 0.06, scrub: 0.06, headband: 0.02, goggles: 0.1, kerchief: 0.04, wreath: 0.08 };
const HALF_W = 0.4;

/** Height of a puppet card's visible figure (m) from its build and hat: head top, feet at y = 0. */
export function figureHeight(look: ResolvedCast["look"]): number {
  return (BUILD_TOP[look.build ?? "adult"] ?? 1.88) + (look.hat ? HAT_TOP[look.hat] ?? 0.08 : 0);
}

/** Corners of a character's proxy: the billboard rectangle that faces the camera (puppets are cards). */
export function characterPoints(c: ResolvedCast, camPos: V3): V3[] {
  const [x, , z] = c.at;
  const yaw = Math.atan2(camPos[0] - x, camPos[2] - z);
  const rx = Math.cos(yaw) * HALF_W, rz = -Math.sin(yaw) * HALF_W, h = figureHeight(c.look);
  return [[x - rx, 0, z - rz], [x + rx, 0, z + rz], [x - rx, h, z - rz], [x + rx, h, z + rz]];
}

/** Corners of a prop's proxy: its axis-aligned bounding box, origin at the bottom centre. */
export function propPoints(p: ResolvedProp): V3[] {
  const [x, y, z] = p.at, [w, h, d] = p.def.size;
  const pts: V3[] = [];
  for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) pts.push([x + (sx * w) / 2, y + sy * h, z + (sz * d) / 2]);
  return pts;
}

export function proxiesFor(layout: ShotLayout, camPos: V3): ProxyObject[] {
  const out: ProxyObject[] = [];
  for (const c of layout.cast) {
    if (!CHARACTER_BY_ID[c.char]) continue;
    out.push({ id: `${c.char}#${c.slot}`, name: c.char, kind: "character", slot: c.slot, points: characterPoints(c, camPos) });
  }
  layout.props.forEach((p, i) => {
    if (p.def.kind === "held") return;
    out.push({ id: `${p.id}#${i}`, name: p.id, kind: "prop", points: propPoints(p) });
  });
  // a held prop is part of its holder; expose it as its own object next to the hand so "the milk bottle" can be pointed at
  layout.cast.forEach((c) => {
    if (!c.holds) return;
    const [x, , z] = c.at, [w, h] = c.holds.size, y = 1.0;
    const yaw = Math.atan2(camPos[0] - x, camPos[2] - z), rx = Math.cos(yaw), rz = -Math.sin(yaw), side = c.pose.side ?? 1, ox = side * 0.3;
    const cx = x + rx * ox, cz = z + rz * ox;
    out.push({
      id: `${c.holds.id}@${c.char}#${c.slot}`, name: c.holds.id, kind: "prop", slot: c.slot,
      points: [[cx - (rx * w) / 2, y, cz - (rz * w) / 2], [cx + (rx * w) / 2, y, cz + (rz * w) / 2], [cx - (rx * w) / 2, y + h, cz - (rz * w) / 2], [cx + (rx * w) / 2, y + h, cz + (rz * w) / 2]],
    });
  });
  return out;
}

/** The pack-agnostic view of a plan, for hitmap.ts. */
export function scenePlanOf(plan: Plan, Scene: ScenePlan["Scene"]): ScenePlan {
  return {
    Scene,
    fps: plan.timeline.fps,
    totalFrames: plan.timeline.totalFrames,
    viewAt(frame: number): FrameView {
      const s = stateAt(plan, frame);
      return {
        frame, shotId: s.layout.shot.id, shotIndex: s.placed.index,
        camera: { pos: s.camera.pos as V3, look: s.camera.look as V3, fov: s.camera.fov, roll: s.camera.roll },
        objects: proxiesFor(s.layout, s.camera.pos as V3),
        text: (s.layout.shot.text ?? []).map((t) => ({ kind: t.kind, words: t.words })),
      };
    },
  };
}
