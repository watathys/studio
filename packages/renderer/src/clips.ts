// Shot clips: which frames of a hook variant make up each shot, and the cache key of each clip.
// Pure and free of React/Remotion, so the render worker can plan a job without loading the 3D engine.
import { createHash } from "node:crypto";
import { type HookLetter, type Part, type Resolution, type ShotList } from "@lore/shared";
import { buildTimeline, type PlacedShot } from "./timeline";
import { PAPER_LOOK_VERSION, RENDERER_VERSION } from "./version";

export { RENDERER_VERSION };

/** One shot of one hook variant, as a clip to render. */
export interface ClipPlan {
  shotId: string;
  part: Part;
  /** The variant whose composition draws it. A body shot is the same in all five; it is drawn once. */
  hook: HookLetter;
  /** Frames in that variant's video, [from, to] both included (what Remotion's `frameRange` takes). */
  from: number;
  to: number;
  frames: number;
  /** Position in the hook's video, 0-based. */
  position: number;
  /** sha256 hex of everything that changes how the clip looks. */
  key: string;
}

/** Same JSON, same text: object keys sorted. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

/** Words are shown up to ~2 s before and ~1 s after the clip (cue hold), so those words belong in its key. */
const CAPTION_LOOK_BEHIND_S = 2;
const CAPTION_LOOK_AHEAD_S = 1;
const ms = (n: number) => Math.round(n * 1000) / 1000;

/**
 * The cache key of one placed shot: sha256 of the shot's JSON, plus the things outside the shot that change its
 * pictures: the previous shots a `match` cut continues from, the whip into the next shot (it bends this shot's last
 * frames), the position in its part (camera side), the captions on screen, the pack version and the resolution.
 * Nothing in it depends on which hook the shot sits under, so a body shot has one key for all five hooks.
 */
export function clipKey(
  list: ShotList,
  timeline: ReturnType<typeof buildTimeline>,
  placed: PlacedShot,
  opts: { packVersion: string; resolution: Resolution },
): string {
  const { shots } = timeline;
  const at = (i: number) => shots[i];
  const samePart = (i: number) => at(i)?.shot.part === placed.shot.part;

  // A `match` cut continues the previous shot's camera, which may itself continue from the one before.
  const chain: unknown[] = [];
  for (let i = placed.index; at(i)?.shot.transition === "match" && samePart(i - 1) && at(i - 1); i--) {
    const prev = at(i - 1)!;
    chain.push({ shot: prev.shot, partIndex: prev.partIndex });
  }

  // Paper pop-up is one take: the camera and everything that stands about come from all the shots before this one in its
  // part. Its own look version, so that a change to it does not draw every other style's clips again.
  const take = list.style === "paper-pop-up" ? { look: PAPER_LOOK_VERSION, before: shots.filter((s) => s.index < placed.index && samePart(s.index)).map((s) => ({ shot: s.shot, frames: s.b - s.a })) } : undefined;

  const next = at(placed.index + 1);
  const whipOut = next && samePart(placed.index + 1) && next.shot.transition === "whip" ? (next.partIndex % 2 ? 1 : -1) : 0;

  const startS = placed.a / timeline.fps;
  const offsetS = placed.offset / timeline.fps;
  const words = (list.captions ?? [])
    .map((c) => ({ part: c.part ?? "body", w: c.w, s: c.s, e: c.e }))
    .filter((c) => c.part === placed.shot.part)
    .map((c) => ({ w: c.w, s: ms(c.s + offsetS - startS), e: ms(c.e + offsetS - startS) }))
    .filter((c) => c.e >= -CAPTION_LOOK_BEHIND_S && c.s <= (placed.b - placed.a) / timeline.fps + CAPTION_LOOK_AHEAD_S);

  return sha256(
    canonicalJson({
      v: 1,
      pack: opts.packVersion,
      res: opts.resolution,
      fps: timeline.fps,
      frames: placed.b - placed.a,
      shot: placed.shot,
      partIndex: placed.partIndex,
      chain,
      whipOut,
      take,
      words,
      // Only when a note set it, so lists that never had one keep the keys (and the cached clips) they had.
      captionStyle: list.captionStyle,
    }),
  );
}

/** Every shot of one hook variant, in order, as clips. */
export function clipPlan(list: ShotList, hook: HookLetter, opts: { packVersion: string; resolution: Resolution }): ClipPlan[] {
  const timeline = buildTimeline(list, hook);
  return timeline.shots.map((placed) => ({
    shotId: placed.shot.id,
    part: placed.shot.part,
    // Hook shots are drawn by their own hook's composition; body shots by whichever variant asks first.
    hook: placed.shot.part === "body" ? hook : (placed.shot.part.slice(5) as HookLetter),
    from: placed.a,
    to: Math.max(placed.a, placed.b - 1),
    frames: Math.max(1, placed.b - placed.a),
    position: placed.index,
    key: clipKey(list, timeline, placed, opts),
  }));
}

/** Frames in a hook variant's video. */
export const videoFrames = (list: ShotList, hook: HookLetter): number => buildTimeline(list, hook).totalFrames;


