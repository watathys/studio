import React from "react";
import { StylePackDataSchema, type CompositionProps, type StyleCatalog, type StylePack } from "@lore/shared";
import { StoryShort } from "./compose/StoryShort";
import { catalogOf, resolve, type ResolvedPack } from "./resolve";
import type { StyleDefinition } from "./types";

/** What the catalog must hold for the planner (and the three sample shot lists) to have something to choose from. */
export const MIN_CATALOG = { sets: 2, characters: 1, poses: 1, faces: 1, lights: 1, cameraMoves: 2 } as const;
export const MAX_CATALOG_ENTRIES = 250;
export const GUIDE_LIMITS = { min: 80, max: 8000 } as const;
export const MAX_REFERENCE_FRAMES = 12;

export class StyleDefinitionError extends Error {
  override name = "StyleDefinitionError";
  constructor(readonly problems: string[]) {
    super(`This style is not valid yet:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  }
}

/** A StylePack plus what the SDK's tools need to know about it. */
export interface DefinedStylePack extends StylePack {
  resolved: ResolvedPack;
  /** Prop ids a character may hold / that stand on the ground, for the sample shot lists. */
  heldProps: string[];
  worldProps: string[];
}

const isComponent = (c: unknown) => typeof c === "function" || (typeof c === "object" && c !== null);
const safeRelative = (p: string) => !p.startsWith("/") && !p.includes("..") && !p.includes("\\") && /\.(png|jpe?g|webp)$/i.test(p);

/** Everything wrong with a definition, in plain words. Empty = fine. */
export function definitionProblems(def: StyleDefinition): string[] {
  const problems: string[] = [];
  const catalog: StyleCatalog = catalogOf(def);

  const data = StylePackDataSchema.safeParse({ slug: def.slug, kind: def.kind, catalog, guideMd: def.guideMd, referenceFrames: def.referenceFrames ?? [] });
  if (!data.success) {
    for (const i of data.error.issues) problems.push(`${i.path.join(".") || "(style)"}: ${i.message}`);
  }
  for (const [category, min] of Object.entries(MIN_CATALOG) as [keyof typeof MIN_CATALOG, number][]) {
    if (catalog[category].length < min) problems.push(`catalog.${category}: needs at least ${min}, has ${catalog[category].length}`);
  }
  const total = Object.values(catalog).reduce((n, list) => n + list.length, 0);
  if (total > MAX_CATALOG_ENTRIES) problems.push(`catalog: ${total} entries is too many for the planner to read (limit ${MAX_CATALOG_ENTRIES}).`);

  const guide = def.guideMd.trim().length;
  if (guide < GUIDE_LIMITS.min) problems.push(`guideMd: write at least ${GUIDE_LIMITS.min} characters of rules for the planner (how this style is cast, staged and lit).`);
  if (guide > GUIDE_LIMITS.max) problems.push(`guideMd: ${guide} characters is too long; keep it under ${GUIDE_LIMITS.max}.`);

  const frames = def.referenceFrames ?? [];
  if (frames.length > MAX_REFERENCE_FRAMES) problems.push(`referenceFrames: at most ${MAX_REFERENCE_FRAMES}.`);
  for (const f of frames) if (!safeRelative(f)) problems.push(`referenceFrames: "${f}" must be a relative .png, .jpg or .webp path inside your repo.`);

  const needsComponent = (kind: string, list: { id: string; Component: unknown }[] | undefined) => {
    for (const x of list ?? []) if (!isComponent(x.Component)) problems.push(`${kind} "${x.id}": Component must be a React component.`);
  };
  needsComponent("set", def.sets);
  needsComponent("character", def.characters);
  needsComponent("prop", def.props);
  needsComponent("crowd", def.crowds);
  for (const s of def.sets) if (s.Foreground !== undefined && !isComponent(s.Foreground)) problems.push(`set "${s.id}": Foreground must be a React component.`);
  for (const m of def.cameraMoves ?? []) if (typeof m.move !== "function") problems.push(`camera move "${m.id}": move must be a function.`);
  return problems;
}

/**
 * Turns your sets, characters, props and rules into a StylePack: the catalog the planner reads (built from the ids and
 * descriptions you wrote, so it can never list something that has no component), your guide, your reference frames,
 * and a Composition that draws any valid ShotList in your style. Throws StyleDefinitionError listing every problem.
 */
export function defineStylePack(def: StyleDefinition): DefinedStylePack {
  const problems = definitionProblems(def);
  if (problems.length) throw new StyleDefinitionError(problems);

  const resolved = resolve(def);
  const Composition: React.FC<CompositionProps & { audioUrl?: string }> = ({ shotList, hook, audioUrl }) =>
    React.createElement(StoryShort, { shotList, hook, pack: resolved, ...(audioUrl ? { audioUrl } : {}) });

  return {
    slug: def.slug,
    kind: def.kind,
    catalog: catalogOf(def),
    guideMd: def.guideMd,
    referenceFrames: def.referenceFrames ?? [],
    Composition: Composition as StylePack["Composition"],
    resolved,
    heldProps: (def.props ?? []).filter((p) => p.kind === "held" || p.kind === "both").map((p) => p.id),
    worldProps: (def.props ?? []).filter((p) => (p.kind ?? "world") !== "held").map((p) => p.id),
  };
}
