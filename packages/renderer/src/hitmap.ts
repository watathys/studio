// Hit map: for a given frame, which shot is on screen and where the named things in it are, in output pixels.
// Computed from the scene itself (the same plan the renderer draws from): each character and hero prop has a proxy box in
// world space, and it is projected with the frame's own camera, whip included. The revision flow uses this to turn
// "make the guy on the left look angrier" or a tap on the preview into a (shot, object) pair.
import * as THREE from "three";
import type { HookLetter, ShotList } from "@lore/shared";
import type { FrameView, ProxyObject, RenderablePack, ScenePlan } from "./types";

/** All the hit map needs from a pack: a name to cache by, and a plan. */
export type Planner = Pick<RenderablePack, "slug" | "plan">;

export const FRAME_W = 1080;
export const FRAME_H = 1920;

export interface Box {
  /** pixels from the top-left of the 1080 x 1920 frame; clipped to the frame */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HitObject {
  id: string;
  name: string;
  kind: ProxyObject["kind"];
  slot?: number;
  box: Box;
  /** fraction of the unclipped box that is inside the frame, 0..1 */
  visible: number;
  /** distance from the camera, metres (smaller = nearer; used to pick the front-most object at a point) */
  depth: number;
}

export interface HitMap {
  frame: number;
  shotId: string;
  shotIndex: number;
  objects: HitObject[];
}

/** Project a view's proxy objects through its camera. Pure: no WebGL involved. */
export function projectView(view: FrameView, width = FRAME_W, height = FRAME_H): HitMap {
  const cam = new THREE.PerspectiveCamera(view.camera.fov, width / height, 0.1, 3000);
  cam.position.set(...view.camera.pos);
  cam.up.set(0, 1, 0);
  cam.lookAt(...view.camera.look);
  cam.rotateZ(view.camera.roll);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  const objects: HitObject[] = [];
  const v = new THREE.Vector3();
  for (const o of view.objects) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, depth = Infinity, behind = 0;
    for (const p of o.points) {
      v.set(...p).applyMatrix4(cam.matrixWorldInverse);
      if (-v.z <= 0.05) { behind++; continue; }
      depth = Math.min(depth, -v.z);
      v.applyMatrix4(cam.projectionMatrix);
      const px = ((v.x + 1) / 2) * width, py = ((1 - v.y) / 2) * height;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    if (behind === o.points.length || !isFinite(x0)) continue;
    const full = Math.max(1e-6, (x1 - x0) * (y1 - y0));
    const cx0 = Math.max(0, x0), cy0 = Math.max(0, y0), cx1 = Math.min(width, x1), cy1 = Math.min(height, y1);
    if (cx1 <= cx0 || cy1 <= cy0) continue; // entirely off screen
    const visible = ((cx1 - cx0) * (cy1 - cy0)) / full;
    objects.push({
      id: o.id, name: o.name, kind: o.kind, ...(o.slot !== undefined ? { slot: o.slot } : {}),
      box: { x: Math.round(cx0), y: Math.round(cy0), w: Math.round(cx1 - cx0), h: Math.round(cy1 - cy0) },
      visible: Math.min(1, visible), depth,
    });
  }
  return { frame: view.frame, shotId: view.shotId, shotIndex: view.shotIndex, objects };
}

const plans = new WeakMap<ShotList, Map<string, ScenePlan>>();
const planFor = (pack: Planner, list: ShotList, hook: HookLetter): ScenePlan => {
  let byHook = plans.get(list);
  if (!byHook) plans.set(list, (byHook = new Map()));
  const key = `${pack.slug}|${hook}`;
  let p = byHook.get(key);
  if (!p) byHook.set(key, (p = pack.plan(list, hook)));
  return p;
};

/**
 * The hit map of one frame of one hook variant: the shot id and the screen-space boxes of every named character and
 * hero prop in it. `frame` is a frame of the rendered video (hook first, then the body after the hook's length).
 */
export function hitmapAt(pack: Planner, list: ShotList, hook: HookLetter, frame: number): HitMap {
  const plan = planFor(pack, list, hook);
  const f = Math.max(0, Math.min(plan.totalFrames - 1, Math.round(frame)));
  return projectView(plan.viewAt(f));
}

/** The front-most object under a pixel, if any (a tap on the preview). */
export function hitTest(map: HitMap, x: number, y: number): HitObject | undefined {
  return map.objects
    .filter((o) => x >= o.box.x && x <= o.box.x + o.box.w && y >= o.box.y && y <= o.box.y + o.box.h)
    .sort((a, b) => a.depth - b.depth)[0];
}
