import {
  hookLettersOf,
  type HookLetter,
  type Resolution,
  type ShotList,
} from "@lore/shared";
import { clipPlan, RENDERER_VERSION, videoFrames, type ClipPlan } from "@lore/renderer/clips";
import type { ClipJob } from "./driver";

/** One distinct clip of a render. A body shot is one unit however many hooks use it. */
export type Unit = ClipPlan & { index: number };

export type Session = {
  projectId: string;
  version: number;
  kind: "draft" | "final";
  resolution: Resolution;
  packVersion: string;
  list: ShotList;
  hooks: HookLetter[];
  plans: Partial<Record<HookLetter, ClipPlan[]>>;
  /** Distinct clips in the order they are drawn: the first hook's shots, then the body, then the other hooks' shots. */
  units: Unit[];
};

/** Part of every clip key: a new renderer or a new style version draws everything again. */
export const packVersionOf = (styleVersionId: string | null) => `${RENDERER_VERSION}:${styleVersionId ?? "default"}`;

export function buildSession(args: {
  projectId: string;
  version: number;
  kind: "draft" | "final";
  resolution: Resolution;
  styleVersionId: string | null;
  list: ShotList;
  hooks?: HookLetter[];
}): Session {
  const hooks = args.hooks ?? hookLettersOf(args.list);
  const packVersion = packVersionOf(args.styleVersionId);
  const plans: Session["plans"] = {};
  const units: Unit[] = [];
  const seen = new Set<string>();
  for (const hook of hooks) {
    plans[hook] = clipPlan(args.list, hook, { packVersion, resolution: args.resolution });
    for (const clip of plans[hook]!) {
      if (seen.has(clip.key)) continue;
      seen.add(clip.key);
      units.push({ ...clip, index: units.length });
    }
  }
  return { projectId: args.projectId, version: args.version, kind: args.kind, resolution: args.resolution, packVersion, list: args.list, hooks, plans, units };
}

export const expectedFrames = (s: Session, hook: HookLetter) => videoFrames(s.list, hook);

/** Encoder settings for a resolution. The same for every clip of a render, so the clips join without re-encoding. */
export function qualityFor(resolution: Resolution): ClipJob["quality"] {
  return resolution === "540x960" ? { crf: 20, preset: "veryfast" } : { crf: 16, preset: "medium" };
}

export const audioBitrateFor = (resolution: Resolution) => (resolution === "540x960" ? "192k" : "256k");

export const clipJobFor = (s: Session, unit: Unit, out: string, footageUrls?: Record<string, string>): ClipJob => ({
  list: s.list,
  footageUrls,
  hook: unit.hook,
  from: unit.from,
  to: unit.to,
  resolution: s.resolution,
  out,
  quality: qualityFor(s.resolution),
});
