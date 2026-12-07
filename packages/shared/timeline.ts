import type { HookLetter } from "./schemas/db/common";
import { hookPart, type Part } from "./schemas/shotlist/parts";
import type { CaptionWord, Shot, ShotList } from "./schemas/shotlist/shotlist";

/** One shot placed on the final timeline of a single hook variant. */
export interface PlacedShot {
  shot: Shot;
  /** order in the rendered video (hook shots first, then body) */
  index: number;
  /**
   * order inside the shot's own part. Anything that changes how a shot LOOKS (camera side, whip direction) must use
   * this and not `index`: the body is shared by all five hooks, so a body shot must look the same under each of them.
   */
  partIndex: number;
  /** first frame of the shot (inclusive) and last frame (exclusive) in the rendered video */
  a: number;
  b: number;
  /** seconds, relative to the shot's own part, at the shot's first frame (the acting clock) */
  localStart: number;
  /** frames to add to a part-relative time to get the rendered frame: 0 for the hook, hookLength for the body */
  offset: number;
}

export interface Timeline {
  hook: HookLetter;
  fps: number;
  hookFrames: number;
  totalFrames: number;
  shots: PlacedShot[];
}

const secToFrames = (s: number, fps: number) => Math.round(s * fps);

/**
 * Sequence the shots of one hook variant by time: hook_X shots from frame 0, then the shared body
 * offset by `hookLength[X]`. Shot boundaries are rounded once, so neighbours always share a frame edge.
 */
export function buildTimeline(list: ShotList, hook: HookLetter): Timeline {
  const fps = list.fps;
  const H = list.hookLength[hook];
  if (!H) throw new Error(`ShotList has no hookLength for hook ${hook}`);
  const hp = hookPart(hook);
  const placed: PlacedShot[] = [];
  const add = (part: Part, offset: number) => {
    const shots = list.shots.filter((s) => s.part === part).sort((p, q) => p.start - q.start);
    shots.forEach((shot, partIndex) => {
      placed.push({
        shot,
        index: placed.length,
        partIndex,
        a: offset + secToFrames(shot.start, fps),
        b: offset + secToFrames(shot.end, fps),
        localStart: shot.start,
        offset,
      });
    });
  };
  add(hp, 0);
  add("body", H);
  const last = placed[placed.length - 1];
  return { hook, fps, hookFrames: H, totalFrames: last ? Math.max(last.b, H) : H, shots: placed };
}

/** The shot on screen at frame `f` (before the first shot: the first; after the last: the last). */
export function placedShotAt(tl: Timeline, f: number): PlacedShot {
  const hit = tl.shots.find((s) => f >= s.a && f < s.b);
  if (hit) return hit;
  const first = tl.shots[0];
  const last = tl.shots[tl.shots.length - 1];
  if (!first || !last) throw new Error("timeline has no shots");
  return f < first.a ? first : last;
}

/**
 * Captions for one hook variant in rendered-video seconds: this hook's words as written, the body's words
 * pushed back by the hook length. Captions of the other hooks are dropped.
 */
export function captionsFor(list: ShotList, hook: HookLetter): { w: string; s: number; e: number }[] {
  const H = (list.hookLength[hook] ?? 0) / list.fps;
  const hp = hookPart(hook);
  const out: { w: string; s: number; e: number }[] = [];
  for (const c of list.captions as CaptionWord[]) {
    const part = c.part ?? "body";
    if (part === hp) out.push({ w: c.w, s: c.s, e: c.e });
    else if (part === "body") out.push({ w: c.w, s: c.s + H, e: c.e + H });
  }
  return out.sort((x, y) => x.s - y.s);
}
