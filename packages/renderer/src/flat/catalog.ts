// Builds a flat style's catalog from its sets and people; poses, faces, lights, props and crowds are shared.
import { type Pace, LANTERN_PRO_FACES, LANTERN_PRO_LIGHTS, LANTERN_PRO_POSES, type CatalogEntry, type StyleCatalog } from "@lore/shared";
import { CROWDS, PROPS } from "./props";

const entry = ({ id, description }: CatalogEntry): CatalogEntry => ({ id, description });

/** The shared camera ids, described as the flat styles move them. */
const CAMERA_MOVES: CatalogEntry[] = [
  { id: "push", description: "Slides in fast from the side, lands with a small roll and keeps travelling; the everyday move." },
  { id: "punch_in", description: "Starts wide, then cuts hard to the closer view on a word, with a shake; for an impact or reveal." },
  { id: "pull_out", description: "Snaps out from very close to show the whole place; a surprise or a punchline." },
  { id: "crane_down", description: "Drops in from high above and lands on the subject; good for establishing a place." },
  { id: "crane_up", description: "Rises up from the floor, then lifts off at the end; good for an ending or for showing scale." },
  { id: "tilt_reveal", description: "Shows the sign or what is up high first, then whips down to the people; a reveal in two steps." },
  { id: "orbit", description: "Swings from one side to the other while the background slides behind; shows depth." },
  { id: "track", description: "A long run past the set; the first person walks in with it." },
  { id: "swoop", description: "Swings in on a steep tilt and rights itself; the most dramatic move, once or twice per short." },
];

/** ... and as a peaceful style moves them. */
const CALM_MOVES: CatalogEntry[] = [
  { id: "push", description: "A slow, even drift to the side; the everyday move." },
  { id: "punch_in", description: "Rests on a wider view, then makes one quiet cut closer on a word; for the thing that matters." },
  { id: "pull_out", description: "Eases back a little to show more of the place; good for an ending or a new thought." },
  { id: "crane_down", description: "Sinks gently from above and comes to rest on the subject; good for arriving somewhere." },
  { id: "crane_up", description: "Rises slowly the whole time; hopeful, good for an ending." },
  { id: "tilt_reveal", description: "Rests on the sign or what is up high, then slides down to the people." },
  { id: "orbit", description: "A slow swing from one side to the other while the background slides behind; shows depth." },
  { id: "track", description: "Strolls along the set while the first person walks in." },
  { id: "swoop", description: "A soft slanting drift, down and across; the most movement this style has." },
];

export const flatCatalog = (sets: readonly CatalogEntry[], characters: readonly CatalogEntry[], pace: Pace = "lively", moreProps: readonly CatalogEntry[] = []): StyleCatalog => ({
  sets: sets.map(entry),
  lights: LANTERN_PRO_LIGHTS,
  characters: characters.map(entry),
  poses: LANTERN_PRO_POSES,
  faces: LANTERN_PRO_FACES,
  props: [...PROPS, ...moreProps].map(entry),
  crowds: CROWDS.map(entry),
  cameraMoves: pace === "calm" ? CALM_MOVES : CAMERA_MOVES,
});
