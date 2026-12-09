import { describe, expect, it } from "vitest";
import { errorMessages, validateShotList } from "@lore/shared";
import { PACK } from "@lore/shared/fixtures";
import { assembleShotList } from "../planner/assemble";
import { fitShots, partEnd } from "../planner/normalize";
import { planPrompt } from "../planner/prompt";
import { planProject } from "./planner-fixtures";

describe("planning a video with three hooks", () => {
  const { project, list } = planProject({}, 3);

  it("asks for the hooks it has and no others", () => {
    const text = planPrompt(project);
    expect(text).toContain("### hook_A");
    expect(text).toContain("### hook_C");
    expect(text).not.toContain("### hook_D");
    expect(text).toContain("Plan the shots for hook_A to hook_C and the body now.");
  });

  it("says when a hook has no on-screen text, so the planner adds none", () => {
    const quiet = { ...project, hooks: project.hooks.map((h) => ({ ...h, on_screen: "" })) };
    expect(planPrompt(quiet)).toContain("No on-screen text for this hook");
    expect(planPrompt(project)).toContain('On screen: "Is this real?"');
  });

  it("assembles a shot list with those hooks only, which passes every rule", () => {
    const out = assembleShotList(list.shots, project);
    expect(Object.keys(out.hookLength)).toEqual(["A", "B", "C"]);
    expect(out.bodyStart).toBe(90);
    expect(new Set(out.captions.map((c) => c.part ?? "body"))).toEqual(new Set(["hook_A", "hook_B", "hook_C", "body"]));
    expect(errorMessages(validateShotList(out, PACK))).toEqual([]);
  });

  it("records the style it was planned in, so the renderer draws it with that style", () => {
    expect(assembleShotList(list.shots, { ...project, styleSlug: "ink-mill" }).style).toBe("ink-mill");
  });

  it("times each hook to its own length", () => {
    expect(partEnd(project, "hook_C")).toBe(3);
    expect(fitShots(list.shots, project).filter((s) => s.part === "hook_C")).toHaveLength(3);
  });

  it("a single hook works too", () => {
    const one = planProject({}, 1);
    expect(planPrompt(one.project)).toContain("Plan the shots for hook_A and the body now.");
    expect(errorMessages(validateShotList(assembleShotList(one.list.shots, one.project), PACK))).toEqual([]);
  });
});
