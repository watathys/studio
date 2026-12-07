import { buildTimeline, HEIGHT, HOOK_LETTERS, WIDTH, type CheckFinding, type HookLetter } from "@lore/shared";
import type { SampleShotList } from "../samples";

export interface StillRecord {
  /** Relative to the output folder. */
  file: string;
  sample: string;
  hook: HookLetter;
  frame: number;
  label: string;
  bytes: number;
  hash: string;
}

/** Frames worth looking at: the middle of every shot of hook A, and one frame of each other hook. */
export function stillFrames(sample: SampleShotList): { hook: HookLetter; frame: number; label: string }[] {
  const out: { hook: HookLetter; frame: number; label: string }[] = [];
  const tl = buildTimeline(sample.shotList, "A");
  for (const p of tl.shots) out.push({ hook: "A", frame: Math.min(tl.totalFrames - 1, Math.floor((p.a + p.b) / 2)), label: p.shot.id });
  for (const h of HOOK_LETTERS) if (h !== "A") out.push({ hook: h, frame: Math.min(tl.hookFrames - 1, 25), label: `hook ${h}` });
  return out;
}

/** The smallest PNG a picture with anything in it can be, at this size. A flat colour is far smaller. */
export const minStillBytes = (scale: number) => Math.round(WIDTH * HEIGHT * scale * scale * 0.004);

/** What the stills say about the pack. Pure. */
export function judgeStills(stills: StillRecord[], scale: number): CheckFinding[] {
  const out: CheckFinding[] = [];
  const min = minStillBytes(scale);
  for (const s of stills) {
    if (s.bytes < min) out.push({ level: "error", where: `${s.sample} ${s.label}`, message: "This frame is blank (a single flat colour). Does the set draw anything?" });
  }
  const counts = new Map<string, number>();
  for (const s of stills) counts.set(s.hash, (counts.get(s.hash) ?? 0) + 1);
  const biggest = Math.max(0, ...counts.values());
  if (stills.length >= 6 && biggest / stills.length > 0.4) {
    out.push({ level: "error", message: `${biggest} of ${stills.length} frames are pixel-identical. The shots are not changing set, cast or camera.` });
  }
  const hookA = (sample: string) => stills.filter((s) => s.sample === sample && s.hook === "A");
  for (const sample of new Set(stills.map((s) => s.sample))) {
    const list = hookA(sample);
    for (let i = 1; i < list.length; i++) {
      if (list[i]!.hash === list[i - 1]!.hash) out.push({ level: "warn", where: `${sample} ${list[i - 1]!.label} / ${list[i]!.label}`, message: "Two different shots rendered the same picture." });
    }
  }
  return out;
}
