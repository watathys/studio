import { validateShotList, type Shot } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { assembleShotList, DEFAULT_MUSIC } from "../planner/assemble";
import { fitShots, partEnd } from "../planner/normalize";
import { planProject } from "./planner-fixtures";

const body = (shots: Shot[]) => shots.filter((s) => s.part === "body");

describe("fitShots", () => {
  it("moves a cut to 2 frames before the nearest word", () => {
    const { project, list } = planProject();
    const fitted = body(fitShots(list.shots, project));
    // The fixture word "word1" starts at 1.05: the cut into b2 goes to 1.05 - 2/30.
    expect(fitted[1]!.start).toBeCloseTo(0.983, 3);
    expect(fitted[0]!.end).toBeCloseTo(0.983, 3);
  });

  it("leaves a cut alone when no word starts within half a second of it", () => {
    const { project, list } = planProject();
    const shots = list.shots.map((s) => (s.id === "b2" ? { ...s, start: 1.3 } : s.id === "b1" ? { ...s, end: 1.3 } : s));
    // Only the words at 0 and after 5 s remain, so nothing is near 1.3 s.
    const sparse = { ...project, words: { ...project.words, body: project.words.body.filter((w) => w.s < 0.5 || w.s > 5) } };
    expect(body(fitShots(shots, sparse))[1]!.start).toBe(1.3);
  });

  it("makes each part gapless and ends it where the part ends", () => {
    const { project, list } = planProject();
    const messy = list.shots.map((s) => (s.id === "b3" ? { ...s, start: 2.4 } : s.id === "b10" ? { ...s, end: 20 } : s.id === "A3" ? { ...s, end: 9 } : s));
    const fitted = fitShots(messy, project);
    const b = body(fitted);
    for (let i = 1; i < b.length; i++) expect(b[i]!.start).toBe(b[i - 1]!.end);
    expect(b[b.length - 1]!.end).toBe(12);
    const a = fitted.filter((s) => s.part === "hook_A");
    expect(a[a.length - 1]!.end).toBe(3);
  });

  it("starts each part at 0", () => {
    const { project, list } = planProject();
    const late = list.shots.map((s) => (s.id === "b1" ? { ...s, start: 0.3 } : s));
    expect(body(fitShots(late, project))[0]!.start).toBe(0);
  });

  it("does not snap a cut when that would leave a shot shorter than 0.25 s", () => {
    const { project, list } = planProject();
    // b2 starts at 0.3 s; the nearest word is "Back" at 0, so snapping would make b1 zero-length.
    const shots = list.shots.map((s) => (s.id === "b2" ? { ...s, start: 0.3 } : s.id === "b1" ? { ...s, end: 0.3 } : s));
    expect(body(fitShots(shots, project))[1]!.start).toBe(0.3);
  });

  it("keeps everything but the times", () => {
    const { project, list } = planProject();
    const fitted = fitShots(list.shots, project);
    expect(fitted).toHaveLength(list.shots.length);
    const b5 = fitted.find((s) => s.id === "b5")!;
    expect({ ...b5, start: 0, end: 0 }).toEqual({ ...list.shots.find((s) => s.id === "b5")!, start: 0, end: 0 });
  });

  it("reports where parts end", () => {
    const { project } = planProject();
    expect(partEnd(project, "body")).toBe(12);
    expect(partEnd(project, "hook_C")).toBe(3);
  });
});

describe("assembleShotList", () => {
  it("fills in everything the model does not write", () => {
    const { project, list } = planProject();
    const full = assembleShotList(list.shots, project);
    expect(full.fps).toBe(30);
    expect(full.hookLength).toEqual(project.hookLength);
    expect(full.bodyStart).toBe(90);
    expect(full.music).toEqual(DEFAULT_MUSIC);
    expect(full.sfx).toEqual([]);
  });

  it("takes bodyStart from the longest hook", () => {
    const { project, list } = planProject();
    const longer = { ...project, hookLength: { ...project.hookLength, D: 108 } };
    expect(assembleShotList(list.shots, longer).bodyStart).toBe(108);
  });

  it("builds captions from the voice's words and puts the first word of each part on frame 0", () => {
    const { project, list } = planProject();
    const nudged = {
      ...project,
      words: {
        body: project.words.body.map((w, i) => (i === 0 ? { ...w, s: 0.01 } : w)),
        hooks: { ...project.words.hooks, B: project.words.hooks.B!.map((w, i) => (i === 0 ? { ...w, s: 0.01 } : w)) },
      },
    };
    const caps = assembleShotList(list.shots, nudged).captions;
    expect(caps.filter((c) => !c.part)[0]).toMatchObject({ w: "Back", s: 0 });
    expect(caps.filter((c) => c.part === "hook_B")[0]).toMatchObject({ w: "Is", s: 0 });
    expect(caps.filter((c) => c.part === "hook_A").map((c) => c.w)).toEqual(["Is", "this", "real"]);
  });

  it("turns the fixture shots into a list with no validator errors", () => {
    const { project, list } = planProject();
    expect(validateShotList(assembleShotList(list.shots, project), project.pack)).toEqual([]);
  });
});
