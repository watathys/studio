// Ink Mill: a complete style built with @lore/style-sdk. See README.md for status and lineage.
import { defineStylePack } from "@lore/style-sdk";
import { characters } from "./characters";
import { crowds } from "./crowd";
import { guideMd } from "./guide";
import { props } from "./props";
import { lane } from "./sets/lane";
import { mill } from "./sets/mill";

export default defineStylePack({
  // Must match lore-style.json.
  slug: "ink-mill",
  kind: "2d",

  sets: [mill, lane],
  characters,
  props,
  crowds,

  guideMd,
  referenceFrames: [],

  // Poses, faces, lights and camera moves default to the SDK's lists.
});
