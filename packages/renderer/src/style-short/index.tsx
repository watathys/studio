// The style-short StylePack: catalog + guide + a Remotion Composition that draws any valid ShotList in it, plus `plan()`
// for the hit map. Built on kelano86/style-short (MIT, FreshStack) by way of the Calpis and Podium kits.
import React from "react";
import type { ComponentType } from "react";
import type { CompositionProps, HookLetter, ShotList } from "@lore/shared";
import type { RenderableCompositionProps, RenderablePack, ScenePlan } from "../types";
import { CATALOG } from "./catalog";
import { StyleShortFilm } from "./Composition";
import { GUIDE_MD } from "./guide";
import { buildPlan, viewAt, type Plan } from "./plan";

const plans = new WeakMap<ShotList, Map<HookLetter, { plan: Plan; scene: ScenePlan }>>();

/** The scene draws on its own canvas (StyleShortFilm), not inside a ThreeCanvas. */
const NoScene: React.FC = () => null;

function planned(list: ShotList, hook: HookLetter) {
  let byHook = plans.get(list);
  if (!byHook) plans.set(list, (byHook = new Map()));
  let p = byHook.get(hook);
  if (!p) {
    const plan = buildPlan(list, hook);
    const scene: ScenePlan = { fps: plan.fps, totalFrames: plan.totalFrames, viewAt: (f) => viewAt(plan, f), Scene: NoScene };
    byHook.set(hook, (p = { plan, scene }));
  }
  return p;
}

const Composition: React.FC<RenderableCompositionProps & { quality?: number }> = ({ shotList, hook, audioUrl, quality }) => {
  const { plan, scene } = planned(shotList, hook);
  return <StyleShortFilm plan={plan} scene={scene} shotList={shotList} hook={hook} {...(audioUrl ? { audioUrl } : {})} {...(quality !== undefined ? { quality } : {})} />;
};

export const styleShort: RenderablePack = {
  slug: "style-short",
  kind: "3d",
  catalog: CATALOG,
  guideMd: GUIDE_MD,
  referenceFrames: [],
  Composition: Composition as ComponentType<CompositionProps>,
  plan: (list, hook) => planned(list, hook).scene,
};
