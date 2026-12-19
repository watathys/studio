// The style-short catalog: every id the planner may use, with its one line (style_versions.catalog). Pure data.
import { LANTERN_PRO_FACES, LANTERN_PRO_LIGHTS, LANTERN_PRO_POSES, type CatalogEntry, type StyleCatalog } from "@lore/shared";
import { CHARACTERS } from "./characters";
import { SET_DEFS } from "./sets";
import { CROWDS, PROPS } from "./vocab";

const entry = ({ id, description }: { id: string; description: string }): CatalogEntry => ({ id, description });

/** The shared camera ids, described as this style moves them: it never zooms or pushes in (a push is a slow arc). */
export const CAMERA_MOVES: CatalogEntry[] = [
  { id: "push", description: "A slow arc round the subject at a steady distance (this style never pushes in); the calm default." },
  { id: "punch_in", description: "A quick sideways settle that lands on a word; only on an impact or reveal." },
  { id: "pull_out", description: "Pull back and up to reveal the place or the crowd around the subject." },
  { id: "crane_down", description: "Crane down from above onto the subject; good for establishing a place." },
  { id: "crane_up", description: "Crane up and away from the subject; good for showing scale or how much." },
  { id: "tilt_reveal", description: "The camera's aim slides from high to the subject; reveals something tall like a tower of cash." },
  { id: "orbit", description: "A wider arc round the subject, a few tens of degrees; shows depth in a place." },
  { id: "track", description: "Side track alongside the action; the frame slides past the set." },
  { id: "swoop", description: "A big arc with a small roll that settles; one dramatic moment per short at most." },
];

export const CATALOG: StyleCatalog = {
  sets: SET_DEFS.map(entry),
  lights: LANTERN_PRO_LIGHTS,
  characters: CHARACTERS.map(entry),
  poses: LANTERN_PRO_POSES,
  faces: LANTERN_PRO_FACES,
  props: PROPS.map(entry),
  crowds: CROWDS.map(entry),
  cameraMoves: CAMERA_MOVES,
};
