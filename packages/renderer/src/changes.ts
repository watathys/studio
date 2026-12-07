// Which clips a new shot list version has to draw again. Pure, like clips.ts: no React, no Remotion.
import { hookLettersOf, type Resolution, type ShotList } from "@lore/shared";
import { clipPlan } from "./clips";

export type ClipDiff = {
  /** Different shots over the hooks and the body (the body is drawn once for all hooks). */
  shots: number;
  /** Shots whose cache key is new: they are drawn again. */
  redrawn: string[];
  /** Shots whose key the old version already had: they come from the clip cache. */
  reused: string[];
};

/**
 * Compares the clips of two versions by cache key. A shot is "reused" when the old version made a clip with the
 * same key (a retimed or moved shot with the same pictures is the same clip), otherwise it is "redrawn".
 * The render worker does exactly this through its clip cache, so this is what the next draft will do.
 */
export function diffClips(before: ShotList, after: ShotList, opts: { packVersion: string; resolution: Resolution }): ClipDiff {
  const old = new Set<string>();
  for (const hook of hookLettersOf(before)) for (const c of clipPlan(before, hook, opts)) old.add(c.key);

  const seen = new Set<string>();
  const redrawn: string[] = [];
  const reused: string[] = [];
  for (const hook of hookLettersOf(after)) {
    for (const c of clipPlan(after, hook, opts)) {
      // A body clip has one key under every hook; a hook clip is only in its own hook's plan.
      if (seen.has(c.key)) continue;
      seen.add(c.key);
      (old.has(c.key) ? reused : redrawn).push(c.shotId);
    }
  }
  return { shots: seen.size, redrawn, reused };
}
