import type { StyleCatalog } from "@lore/shared";
import { DEFAULT_CAMERA_MOVE_DEFS } from "./camera";
import { DEFAULT_FACES, DEFAULT_LIGHTS, DEFAULT_POSES } from "./defaults";
import type { CameraMoveDef, CharacterDef, CrowdDef, LightDef, PropDef, SetDef, StyleDefinition } from "./types";

/** A definition with its defaults filled in and its components indexed by id. */
export interface ResolvedPack {
  sets: Map<string, SetDef>;
  characters: Map<string, CharacterDef>;
  props: Map<string, PropDef>;
  crowds: Map<string, CrowdDef>;
  lights: LightDef[];
  moves: Map<string, CameraMoveDef["move"]>;
}

const byId = <T extends { id: string }>(list: T[] | undefined) => new Map((list ?? []).map((x) => [x.id, x]));

export function resolve(def: StyleDefinition): ResolvedPack {
  return {
    sets: byId(def.sets),
    characters: byId(def.characters),
    props: byId(def.props),
    crowds: byId(def.crowds),
    lights: def.lights ?? DEFAULT_LIGHTS,
    moves: new Map((def.cameraMoves ?? DEFAULT_CAMERA_MOVE_DEFS).map((m) => [m.id, m.move])),
  };
}

const entry = ({ id, description }: { id: string; description: string }) => ({ id, description });

/** The catalog the planner reads: ids and one-line descriptions, taken from the definition so they cannot drift from the components. */
export function catalogOf(def: StyleDefinition): StyleCatalog {
  return {
    sets: def.sets.map(entry),
    lights: (def.lights ?? DEFAULT_LIGHTS).map(entry),
    characters: def.characters.map(entry),
    poses: (def.poses ?? DEFAULT_POSES).map(entry),
    faces: (def.faces ?? DEFAULT_FACES).map(entry),
    props: (def.props ?? []).map(entry),
    crowds: (def.crowds ?? []).map(entry),
    cameraMoves: (def.cameraMoves ?? DEFAULT_CAMERA_MOVE_DEFS).map(entry),
  };
}
