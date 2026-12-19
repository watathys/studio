// A tiny authoring helper for the sample ShotLists: a compact shot description in, a full ShotList out.
// (Real ShotLists come from the planner; these exist so the look can be checked by eye in Remotion Studio.)
import { FPS, HEIGHT, WIDTH, hookPart, type CaptionWord, type CastMember, type HookLetter, type Shot, type ShotList } from "@lore/shared";

export const HOOKS: HookLetter[] = ["A", "B", "C", "D", "E"];

export interface ShotSpec {
  set: string;
  light: string;
  move: string;
  framing: "wide" | "medium" | "close" | "insert";
  /** seconds */
  dur: number;
  cast?: CastMember[];
  crowd?: string;
  props?: { id: string; at: [number, number] }[];
  intensity?: number;
  text?: { kind: "title" | "label" | "sign"; words: string }[];
  transition?: "cut" | "whip" | "match";
}

export const person = (char: string, pose: string, face: string, x: number, z: number, holds?: string, action?: string): CastMember => ({
  char, pose, face, at: [x, z], ...(holds ? { holds } : {}), ...(action ? { action } : {}),
});

/** Spread a sentence over [start, start + dur] seconds, one word each, a touch longer for longer words. */
export function speak(text: string, start: number, dur: number, part?: CaptionWord["part"]): CaptionWord[] {
  const words = text.split(/\s+/).filter(Boolean);
  const weights = words.map((w) => 0.6 + w.replace(/[^a-z0-9]/gi, "").length * 0.12);
  const total = weights.reduce((a, b) => a + b, 0);
  let t = start;
  return words.map((w, i) => {
    const d = (weights[i]! / total) * dur;
    const c: CaptionWord = { w, s: Math.round(t * 1000) / 1000, e: Math.round((t + d * 0.88) * 1000) / 1000, ...(part ? { part } : {}) };
    t += d;
    return c;
  });
}

export function makeShotList(o: { hooks: Record<HookLetter, ShotSpec[]>; hookLines: Record<HookLetter, string>; body: ShotSpec[]; bodyLine: string; music?: string; /** every shot this much longer */ stretch?: number }): ShotList {
  const shots: Shot[] = [];
  const stretch = o.stretch ?? 1;
  const lay = (part: Shot["part"], prefix: string, specs: ShotSpec[]) => {
    let t = 0;
    specs.forEach((s, i) => {
      shots.push({
        id: `${prefix}${i + 1}`, part, start: Math.round(t * 1000) / 1000, end: Math.round((t + s.dur * stretch) * 1000) / 1000,
        set: s.set, light: s.light, cast: s.cast ?? [], ...(s.crowd ? { crowd: s.crowd } : {}), ...(s.props ? { props: s.props } : {}),
        camera: { move: s.move, framing: s.framing, intensity: s.intensity ?? 0.5 },
        ...(s.text ? { text: s.text } : {}), ...(s.transition ? { transition: s.transition } : {}),
      });
      t += s.dur * stretch;
    });
    return t;
  };
  const captions: CaptionWord[] = [];
  for (const h of HOOKS) {
    const len = lay(hookPart(h), `${h}`, o.hooks[h]);
    captions.push(...speak(o.hookLines[h], 0, len - 0.25, hookPart(h)));
  }
  const bodyLen = lay("body", "b", o.body);
  captions.push(...speak(o.bodyLine, 0, bodyLen - 0.3));
  const hookFrames = Math.round(3 * stretch * FPS);
  return {
    fps: FPS, width: WIDTH, height: HEIGHT,
    hookLength: { A: hookFrames, B: hookFrames, C: hookFrames, D: hookFrames, E: hookFrames },
    bodyStart: hookFrames,
    shots, captions,
    music: { trackId: o.music ?? "warm-loop", gainDb: -14 },
    sfx: [{ id: "whoosh", at: 0.6, gainDb: -8 }],
  };
}
