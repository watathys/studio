import { describe, expect, it } from "vitest";
import { applyShotPatch } from "../planner/patch";
import { planProject } from "./planner-fixtures";

const { list } = planProject();
const b3 = list.shots.find((s) => s.id === "b3")!;
const patch = (...ops: Parameters<typeof applyShotPatch>[1]) => applyShotPatch(b3, ops);

describe("applyShotPatch", () => {
  it("replaces fields at any depth", () => {
    const r = patch({ op: "replace", path: "/light", value: "night" }, { op: "replace", path: "/camera/framing", value: "wide" }, { op: "replace", path: "/cast/0/face", value: "happy" });
    expect("shot" in r && r.shot).toMatchObject({ light: "night", camera: { framing: "wide" }, cast: [{ face: "happy" }] });
  });

  it("adds a prop at the end, and a crowd", () => {
    const r = patch({ op: "add", path: "/props/-", value: { id: "mug", at: [1, 1] } }, { op: "add", path: "/crowd", value: "diners" });
    expect("shot" in r && r.shot).toMatchObject({ props: [{ id: "mug", at: [1, 1] }], crowd: "diners" });
  });

  it("removes a field", () => {
    const r = patch({ op: "remove", path: "/crowd" });
    expect("shot" in r && r.shot.crowd).toBeUndefined();
  });

  it("does not change the shot it was given", () => {
    patch({ op: "replace", path: "/light", value: "night" });
    expect(b3.light).toBe("golden");
  });

  it("never changes id, part, start or end", () => {
    for (const path of ["/id", "/part", "/start", "/end"]) {
      const r = patch({ op: "replace", path, value: "x" });
      expect("problems" in r && r.problems[0]).toMatch(new RegExp(`${path} cannot be changed`));
    }
  });

  it("reports paths that do not exist", () => {
    expect("problems" in patch({ op: "replace", path: "/cast/3/face", value: "happy" })).toBe(true);
    expect("problems" in patch({ op: "replace", path: "/camera/zoom/x", value: 1 })).toBe(true);
    const r = patch({ op: "replace", path: "/text", value: [] });
    expect("problems" in r && r.problems[0]).toMatch(/has no "text" to replace \(use add\)/);
  });

  it("requires a value for add and replace", () => {
    expect("problems" in patch({ op: "add", path: "/crowd" })).toBe(true);
  });

  it("rejects a result that is not a valid shot", () => {
    const r = patch({ op: "replace", path: "/set", value: 5 });
    expect("problems" in r && r.problems[0]).toMatch(/shot b3 after the patch: set/);
    const framing = patch({ op: "replace", path: "/camera/framing", value: "huge" });
    expect("problems" in framing).toBe(true);
  });
});
