// What the review page needs from the renderer, without WebGL or Remotion: where a click landed, and the shot timeline.
// Imported by the Next.js server (`/api/hit`), so keep this file free of React and anything that draws.
import type { HookLetter, ReviewTimeline, ShotList } from "@lore/shared";
import { FRAME_H, FRAME_W, hitmapAt, hitTest, type HitObject } from "./hitmap";
import { plannerFor } from "./planners";
import { buildTimeline } from "./timeline";

/** A click this close (frame pixels, of 1080 wide) to a character or prop that it just missed still counts as that object. */
export const HIT_SLOP_PX = 48;

export type Located = {
  shotId: string;
  /** What is under the click: the id stored in `revision_notes.object_id`, a readable name, and what it is. */
  object: { id: string; name: string; kind: HitObject["kind"] } | null;
};

const gap = (o: HitObject, x: number, y: number) =>
  Math.hypot(Math.max(o.box.x - x, 0, x - (o.box.x + o.box.w)), Math.max(o.box.y - y, 0, y - (o.box.y + o.box.h)));

/**
 * The shot on screen at `frame` of a hook's video and the object under (x, y), both 0..1 inside the frame.
 * Uses the renderer's hit map, so it points at what the camera really sees, whip pans included.
 */
export function locate(list: ShotList, hook: HookLetter, frame: number, x: number, y: number): Located {
  if (list.film) return { shotId: filmShotAt(list, hook, frame), object: null }; // built in code: nothing here knows what is where
  const map = hitmapAt(plannerFor(list), list, hook, frame);
  const px = x * FRAME_W;
  const py = y * FRAME_H;
  let obj = hitTest(map, px, py);
  if (!obj) {
    const near = map.objects.map((o) => ({ o, d: gap(o, px, py) })).filter((c) => c.d <= HIT_SLOP_PX).sort((p, q) => p.d - q.d || p.o.depth - q.o.depth)[0];
    obj = near?.o;
  }
  return { shotId: map.shotId, object: obj ? { id: obj.id, name: obj.name, kind: obj.kind } : null };
}

function filmShotAt(list: ShotList, hook: HookLetter, frame: number): string {
  const { shots } = buildTimeline(list, hook);
  return (shots.find((p) => frame < p.b) ?? shots[shots.length - 1]!).shot.id;
}

/** One hook's video as the review page needs it: fps, length, and the frames of every shot. */
export function reviewTimeline(list: ShotList, hook: HookLetter): ReviewTimeline {
  const tl = buildTimeline(list, hook);
  return {
    hook,
    fps: tl.fps,
    totalFrames: tl.totalFrames,
    hookFrames: tl.hookFrames,
    shots: tl.shots.map((p) => ({ id: p.shot.id, a: p.a, b: p.b, part: p.shot.part })),
  };
}
