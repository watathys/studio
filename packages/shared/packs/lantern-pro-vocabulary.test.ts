import { describe, expect, it } from "vitest";
import { StyleCatalogSchema } from "../schemas/stylepack";
import {
  LANTERN_PRO_CAMERA_MOVES,
  LANTERN_PRO_FACES,
  LANTERN_PRO_LIGHTS,
  LANTERN_PRO_POSES,
} from "./lantern-pro-vocabulary";

describe("lantern-pro vocabulary", () => {
  it("is a valid catalog (ids unique, one-line descriptions)", () => {
    const result = StyleCatalogSchema.safeParse({
      sets: [],
      lights: LANTERN_PRO_LIGHTS,
      characters: [],
      poses: LANTERN_PRO_POSES,
      faces: LANTERN_PRO_FACES,
      props: [],
      crowds: [],
      cameraMoves: LANTERN_PRO_CAMERA_MOVES,
    });
    expect(result.success, result.success ? "" : result.error.message).toBe(true);
  });

  it("has exactly the engine's 18 faces and 12 gestures", () => {
    expect(LANTERN_PRO_FACES.map((f) => f.id).sort()).toEqual(
      ["amused", "angry", "deadpan", "excited", "happy", "joy", "laugh", "neutral", "proud", "sad", "sheepish", "shocked", "skeptical", "sly", "smug", "surprised", "thinking", "worried"],
    );
    expect(LANTERN_PRO_POSES.map((p) => p.id).sort()).toEqual(
      ["chest", "chin", "cross", "fists", "hips", "open", "point", "present", "raise", "rest", "shrug", "wave"],
    );
  });
});
