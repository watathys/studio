import { describe, expect, it } from "vitest";
import { StylePackDataSchema } from "@lore/shared";
import { StyleDefinitionError, defineStylePack, definitionProblems } from "../define";
import { DEFAULT_CAMERA_MOVE_DEFS } from "../camera";
import { definition } from "./fixtures";

describe("defineStylePack", () => {
  it("builds a StylePack whose data passes the shared schema", () => {
    const pack = defineStylePack(definition());
    const { Composition: _c, resolved: _r, heldProps: _h, worldProps: _w, ...data } = pack;
    expect(StylePackDataSchema.safeParse(data).success).toBe(true);
    expect(pack.catalog.sets.map((s) => s.id)).toEqual(["set_1", "set_2"]);
    expect(pack.catalog.props.map((p) => p.id)).toEqual(["prop_1", "prop_2", "prop_3"]);
  });

  it("gives every style the default poses, faces, lights and camera moves unless it brings its own", () => {
    const { catalog } = defineStylePack(definition());
    expect(catalog.poses.length).toBeGreaterThan(5);
    expect(catalog.faces.map((f) => f.id)).toContain("neutral");
    expect(catalog.lights.map((l) => l.id)).toEqual(["day", "golden", "dusk", "night"]);
    expect(catalog.cameraMoves.map((m) => m.id)).toEqual(DEFAULT_CAMERA_MOVE_DEFS.map((m) => m.id));
  });

  it("splits props into held and world", () => {
    const pack = defineStylePack(definition());
    expect(pack.heldProps).toEqual(["prop_2", "prop_3"]);
    expect(pack.worldProps).toEqual(["prop_1", "prop_3"]);
  });

  it("lists every problem at once, in plain words", () => {
    const bad = definition({ sets: 1, characters: 0, props: 0, crowds: 0 }, { slug: "Bad Slug", guideMd: "too short", referenceFrames: ["/etc/passwd.png", "../x.png", "a.gif"] });
    const problems = definitionProblems(bad);
    expect(problems.join("\n")).toMatch(/slug/);
    expect(problems.join("\n")).toMatch(/catalog\.sets: needs at least 2, has 1/);
    expect(problems.join("\n")).toMatch(/catalog\.characters: needs at least 1/);
    expect(problems.join("\n")).toMatch(/guideMd: write at least/);
    expect(problems.filter((p) => p.startsWith("referenceFrames"))).toHaveLength(3);
    expect(() => defineStylePack(bad)).toThrow(StyleDefinitionError);
  });

  it("refuses ids that are not lowercase, duplicate ids, and multi-line descriptions", () => {
    const base = definition();
    const problems = definitionProblems({
      ...base,
      sets: [
        { ...base.sets[0]!, id: "Diner" },
        { ...base.sets[1]!, id: "set_2" },
        { ...base.sets[1]!, id: "set_2", description: "two\nlines" },
      ],
    }).join("\n");
    expect(problems).toMatch(/use lowercase/);
    expect(problems).toMatch(/duplicate id "set_2"/);
    expect(problems).toMatch(/single line/);
  });

  it("refuses a Component that is not a component and a camera move that is not a function", () => {
    const base = definition();
    const problems = definitionProblems({
      ...base,
      sets: [{ ...base.sets[0]!, Component: "div" as never }, base.sets[1]!],
      cameraMoves: [{ id: "a", description: "x", move: 3 as never }, { id: "b", description: "y", move: () => ({ zoom: 0, panX: 0, panY: 0, roll: 0 }) }],
    }).join("\n");
    expect(problems).toMatch(/set "set_1": Component must be a React component/);
    expect(problems).toMatch(/camera move "a": move must be a function/);
  });
});
