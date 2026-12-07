// The Lantern Pro catalog: every id Claude may use, with its one-line description (style_versions.catalog).
import { LANTERN_PRO_CAMERA_MOVES, LANTERN_PRO_LIGHTS, type CatalogEntry, type StyleCatalog } from "@lore/shared";
import { CHARACTERS } from "./characters";
import { CROWD_DEFS } from "./crowds";
import { FACES, POSES } from "./poses";
import { PROP_SPECS } from "./props";
import { SET_SPECS } from "./sets";

const entry = ({ id, description }: { id: string; description: string }): CatalogEntry => ({ id, description });

export const CATALOG: StyleCatalog = {
  sets: SET_SPECS.map(entry),
  lights: LANTERN_PRO_LIGHTS,
  characters: CHARACTERS.map(entry),
  poses: POSES.map(entry),
  faces: FACES.map(entry),
  props: PROP_SPECS.map(entry),
  crowds: CROWD_DEFS.map(entry),
  cameraMoves: LANTERN_PRO_CAMERA_MOVES,
};
