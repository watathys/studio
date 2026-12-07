// A complete style, from nothing. Copy this repo, change the art and the words, and keep the shape.
import { defineStylePack } from "@lore/style-sdk";
import { characters } from "./characters";
import { crowds } from "./crowd";
import { guideMd } from "./guide";
import { props } from "./props";
import { kitchen } from "./sets/kitchen";
import { market } from "./sets/market";
import { rooftop } from "./sets/rooftop";
import { station } from "./sets/station";

export default defineStylePack({
  // Must match lore-style.json.
  slug: "paper-lanterns-starter",
  kind: "2d",

  // The planner reads each entry's id and description to choose what to put in a shot. Write them like a casting note.
  sets: [market, kitchen, rooftop, station],
  characters,
  props,
  crowds,

  // Rules for the planner, and 3-6 finished frames from this style (made by `pnpm check`, then copied into references/).
  guideMd,
  referenceFrames: ["references/market.png", "references/kitchen.png", "references/rooftop.png", "references/station.png"],

  // Poses, faces, lights and camera moves default to the SDK's lists. Pass your own arrays to replace them.
});
