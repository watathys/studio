// Turns a flat style's parts into a pack: the plan is made once per (list, hook) and shared by the drawing and the hit map.
import React, { type ComponentType } from "react";
import type { CompositionProps, HookLetter, ShotList, StyleCatalog } from "@lore/shared";
import type { RenderableCompositionProps, RenderablePack } from "../types";
import { buildFlatPlan, flatScenePlan, type FlatPlan, type FlatStyle } from "./plan";

export interface FilmProps { plan: FlatPlan; shotList: ShotList; hook: HookLetter; audioUrl?: string }

export function flatPack(o: { style: FlatStyle; catalog: StyleCatalog; guideMd: string; Film: ComponentType<FilmProps> }): RenderablePack {
  const plans = new WeakMap<ShotList, Map<HookLetter, FlatPlan>>();
  const planned = (list: ShotList, hook: HookLetter): FlatPlan => {
    const byHook = plans.get(list) ?? new Map<HookLetter, FlatPlan>();
    const plan = byHook.get(hook) ?? buildFlatPlan(o.style, list, hook);
    plans.set(list, byHook.set(hook, plan));
    return plan;
  };
  const { Film } = o;
  const Composition = ({ shotList, hook, audioUrl }: RenderableCompositionProps) => (
    <Film plan={planned(shotList, hook)} shotList={shotList} hook={hook} {...(audioUrl ? { audioUrl } : {})} />
  );
  return { slug: o.style.slug, kind: "2d", catalog: o.catalog, guideMd: o.guideMd, referenceFrames: [], Composition: Composition as ComponentType<CompositionProps>, plan: (list, hook) => flatScenePlan(planned(list, hook)) };
}
