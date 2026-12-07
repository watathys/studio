// The Lantern Pro StylePack: catalog + guide + a Remotion Composition that draws any valid ShotList in it,
// plus `plan()` (used by the hit map). The first style on the platform.
import React from "react";
import type { ComponentType } from "react";
import type { CompositionProps, HookLetter, ShotList } from "@lore/shared";
import { StoryShort } from "../StoryShort";
import type { RenderableCompositionProps, RenderablePack, ScenePlan } from "../types";
import { CATALOG } from "./catalog";
import { GUIDE_MD } from "./guide";
import { buildPlan, scenePlanOf } from "./plan";
import { Scene } from "./Scene";

const plans = new WeakMap<ShotList, Map<HookLetter, ScenePlan>>();

function plan(list: ShotList, hook: HookLetter): ScenePlan {
  let byHook = plans.get(list);
  if (!byHook) plans.set(list, (byHook = new Map()));
  let p = byHook.get(hook);
  if (!p) {
    const built = buildPlan(list, hook);
    const SceneOfPlan: React.FC = () => <Scene plan={built} />;
    byHook.set(hook, (p = scenePlanOf(built, SceneOfPlan)));
  }
  return p;
}

const Composition: React.FC<RenderableCompositionProps> = ({ shotList, hook, audioUrl }) => (
  <StoryShort shotList={shotList} hook={hook} pack={lanternPro} {...(audioUrl ? { audioUrl } : {})} />
);

export const lanternPro: RenderablePack = {
  slug: "lantern-pro",
  kind: "3d",
  catalog: CATALOG,
  guideMd: GUIDE_MD,
  referenceFrames: [],
  Composition: Composition as ComponentType<CompositionProps>,
  plan,
};
