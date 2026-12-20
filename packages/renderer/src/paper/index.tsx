// The paper pop-up StylePack: a 3D world of cut card in one long take. Geometry, textures, cast and guide are our own.
import type { ComponentType } from "react";
import type { CompositionProps, HookLetter, ShotList } from "@lore/shared";
import type { RenderableCompositionProps, RenderablePack, ScenePlan } from "../types";
import { PaperPopUpFilm } from "./Composition";
import { buildPaperPlan, paperScenePlan, type PaperPlan } from "./plan";
import { CATALOG, GUIDE_MD, PEOPLE, SLUG } from "./style";

const NoScene = () => null;
const plans = new WeakMap<ShotList, Map<HookLetter, { plan: PaperPlan; scene: ScenePlan }>>();

function planned(list: ShotList, hook: HookLetter) {
  const byHook = plans.get(list) ?? new Map<HookLetter, { plan: PaperPlan; scene: ScenePlan }>();
  plans.set(list, byHook);
  const known = byHook.get(hook);
  if (known) return known;
  const plan = buildPaperPlan(PEOPLE, list, hook);
  const made = { plan, scene: paperScenePlan(plan, NoScene) };
  byHook.set(hook, made);
  return made;
}

const Composition = ({ shotList, hook, audioUrl, samples }: RenderableCompositionProps & { samples?: number }) => {
  const { plan, scene } = planned(shotList, hook);
  return <PaperPopUpFilm plan={plan} scene={scene} shotList={shotList} hook={hook} {...(audioUrl ? { audioUrl } : {})} {...(samples ? { samples } : {})} />;
};

export const paperPopUp: RenderablePack = {
  slug: SLUG, kind: "3d", catalog: CATALOG, guideMd: GUIDE_MD, referenceFrames: [],
  Composition: Composition as ComponentType<CompositionProps>,
  plan: (list, hook) => planned(list, hook).scene,
};
