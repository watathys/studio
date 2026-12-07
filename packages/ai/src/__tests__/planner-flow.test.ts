import type Anthropic from "@anthropic-ai/sdk";
import type { PlanJobResult, ShotList } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { OPUS_MODEL } from "../clients/anthropic";
import { applyCritique, pickReferenceFrames } from "../planner/critique";
import { planShotList } from "../planner/plan-shot-list";
import { runPlanJob, type PlanStore } from "../planner/run-plan-job";
import { fakeClient } from "./fake-client";
import { planProject, png, sheetFor } from "./planner-fixtures";

const weak = (shot_id: string, patch: unknown[] = [{ op: "replace", path: "/light", value: "night" }]) => ({
  shot_id,
  problem: "flat_light",
  why: "The light looks flat.",
  patch,
});
const review = (weakest: unknown[], summary = "The middle of the body was flat.") => ({ input: { summary, weakest } });

/** Records saves, and answers stills with one contact sheet (or null). */
function harness(stills: "sheet" | "none" = "sheet") {
  const saved: { version: number; list: ShotList; note: string }[] = [];
  const annotated: { version: number; note: string }[] = [];
  let stillsCalls = 0;
  return {
    saved,
    annotated,
    stillsCalls: () => stillsCalls,
    opts: {
      saveVersion: async (list: ShotList, note: string) => {
        saved.push({ version: saved.length + 1, list, note });
        return saved.length;
      },
      annotate: async (version: number, note: string) => void annotated.push({ version, note }),
      renderStills: async (_v: number, list: ShotList) => {
        stillsCalls++;
        return stills === "sheet" ? sheetFor(list) : null;
      },
    },
  };
}

describe("planShotList: the plan", () => {
  it("asks Opus with cached rules, catalog and guide, and returns a valid ShotList", async () => {
    const { project, list } = planProject();
    const { client, calls } = fakeClient([{ input: { shots: list.shots } }]);
    const h = harness("none");
    const result = await planShotList(project, { client, ...h.opts });

    expect(calls).toHaveLength(1);
    expect(calls[0]!.model).toBe(OPUS_MODEL);
    const system = calls[0]!.system as Anthropic.TextBlockParam[];
    expect(system).toHaveLength(3);
    expect(system.every((b) => b.cache_control?.type === "ephemeral")).toBe(true);
    expect(system[0]!.text).toMatch(/first draft must already be the good one/);
    expect(system[1]!.text).toMatch(/### sets\n- street: The street\./);
    expect(system[2]!.text).toMatch(/Keep it warm/);
    expect(result.version).toBe(1);
    expect(result.critiqued).toBe(false);
    expect(h.saved).toHaveLength(1);
    expect(h.saved[0]!.note).toMatch(/First plan/);
    expect(result.list.captions.length).toBeGreaterThan(0);
  });

  it("puts every word's start time and each hook's exact length in the prompt", async () => {
    const { project, list } = planProject();
    const { client, calls } = fakeClient([{ input: { shots: list.shots } }]);
    await planShotList(project, { client, ...harness("none").opts });
    const prompt = calls[0]!.messages[0]!.content as string;
    expect(prompt).toMatch(/the voice ends at 12\.00 s/);
    expect(prompt).toMatch(/### hook_B: runs exactly 3\.00 s \(90 frames\)/);
    expect(prompt).toMatch(/0\.00 Is {2}1\.05 this {2}2\.05 real/);
    expect(prompt).toMatch(/1\.05 word1/);
  });

  it("sends validator problems back and accepts the corrected plan", async () => {
    const { project, list } = planProject();
    const broken = list.shots.map((s) => (s.id === "b2" ? { ...s, set: "moon" } : s));
    const { client, calls } = fakeClient([{ input: { shots: broken } }, { input: { shots: list.shots } }]);
    const result = await planShotList(project, { client, ...harness("none").opts });
    expect(calls).toHaveLength(2);
    const feedback = JSON.stringify(calls[1]!.messages.at(-1)!.content);
    expect(feedback).toMatch(/unknown set \\"moon\\"/);
    expect(result.list.shots.find((s) => s.id === "b2")!.set).toBe("cafe");
  });

  it("gives up after 2 retries with the problems", async () => {
    const { project, list } = planProject();
    const broken = { input: { shots: list.shots.map((s) => (s.id === "b2" ? { ...s, set: "moon" } : s)) } };
    const { client } = fakeClient([broken, broken, broken]);
    await expect(planShotList(project, { client, ...harness("none").opts })).rejects.toThrow(/still invalid after 2 retries/);
  });

  it("repairs cut timing itself, so a slightly-off plan needs no retry", async () => {
    const { project, list } = planProject();
    const off = list.shots.map((s) => (s.id === "b4" ? { ...s, start: 3.2 } : s.id === "b3" ? { ...s, end: 3.2 } : s));
    const { client, calls } = fakeClient([{ input: { shots: off } }]);
    const result = await planShotList(project, { client, ...harness("none").opts });
    expect(calls).toHaveLength(1);
    expect(result.list.shots.find((s) => s.id === "b4")!.start).toBeCloseTo(3.05 - 2 / 30, 3);
  });
});

describe("planShotList: the self-review", () => {
  it("renders stills, sends the sheet and reference frames to Opus, applies the patch and saves version 2", async () => {
    const { project, list } = planProject();
    const withRefs = { ...project, referenceImages: [png(1), png(2), png(3), png(4), png(5)] };
    const { client, calls } = fakeClient([{ input: { shots: list.shots } }, review([weak("b3")]), review([], "Looks good now.")]);
    const h = harness();
    const result = await planShotList(withRefs, { client, ...h.opts });

    expect(result.versions.map((v) => v.version)).toEqual([1, 2]);
    expect(result.version).toBe(2);
    expect(result.critiqued).toBe(true);
    expect(result.list.shots.find((s) => s.id === "b3")!.light).toBe("night");
    expect(h.saved[0]!.list.shots.find((s) => s.id === "b3")!.light).toBe("golden"); // version 1 is untouched
    expect(h.saved[1]!.note).toMatch(/Self-review round 1: The middle of the body was flat\. Fixed b3 \(flat light\)\./);

    // Round 1 call: Opus, system caches shared with the plan call, then the critic brief; 5 reference frames + 1 sheet.
    const round1 = calls[1]!;
    expect(round1.model).toBe(OPUS_MODEL);
    const system = round1.system as Anthropic.TextBlockParam[];
    expect(system.slice(0, 3)).toEqual(calls[0]!.system);
    expect(system[3]!.text).toMatch(/Find the 3 weakest shots/);
    const content = round1.messages[0]!.content as Anthropic.ContentBlockParam[];
    expect(content.filter((b) => b.type === "image")).toHaveLength(6);
    expect(JSON.stringify(content)).toMatch(/Contact sheet 1 of 1: 5 tiles per row.*A1 \(hook_A\)/);
    expect(JSON.stringify(content)).toMatch(/\\"says\\":\\"word1\\"/);
  });

  it("stops early when the review finds nothing, and adds that to the note", async () => {
    const { project, list } = planProject();
    const { client, calls } = fakeClient([{ input: { shots: list.shots } }, review([], "The draft already reads well.")]);
    const h = harness();
    const result = await planShotList(project, { client, ...h.opts });
    expect(calls).toHaveLength(2);
    expect(h.stillsCalls()).toBe(1);
    expect(result.versions).toHaveLength(1);
    expect(result.note).toMatch(/First plan.*Self-review round 1: The draft already reads well\. Nothing needed fixing\./);
    expect(h.annotated).toEqual([{ version: 1, note: result.note }]);
  });

  it("runs at most 2 rounds", async () => {
    const { project, list } = planProject();
    const { client, calls } = fakeClient([
      { input: { shots: list.shots } },
      review([weak("b3")]),
      review([weak("b6", [{ op: "replace", path: "/light", value: "day" }])]),
      review([weak("b7")]), // would be round 3: never asked for
    ]);
    const h = harness();
    const result = await planShotList(project, { client, ...h.opts });
    expect(calls).toHaveLength(3);
    expect(result.versions.map((v) => v.version)).toEqual([1, 2, 3]);
    expect(h.stillsCalls()).toBe(2);
    expect(result.list.shots.find((s) => s.id === "b3")!.light).toBe("night");
    expect(result.list.shots.find((s) => s.id === "b6")!.light).toBe("day");
  });

  it("feeds a patch that breaks the rules back to the model", async () => {
    const { project, list } = planProject();
    // b3 is medium between two wide shots: making it "wide" repeats its neighbours' framing.
    const bad = weak("b3", [{ op: "replace", path: "/camera/framing", value: "wide" }]);
    const good = weak("b3", [{ op: "replace", path: "/light", value: "day" }]);
    const { client, calls } = fakeClient([{ input: { shots: list.shots } }, review([bad]), review([good])]);
    const h = harness();
    await planShotList(project, { client, maxRounds: 1, ...h.opts });
    expect(calls).toHaveLength(3);
    expect(JSON.stringify(calls[2]!.messages.at(-1)!.content)).toMatch(/The patched shot list breaks the rules.*both use/);
  });

  it("skips the review, and keeps version 1, when the stills worker does not answer", async () => {
    const { project, list } = planProject();
    const { client, calls } = fakeClient([{ input: { shots: list.shots } }]);
    const result = await planShotList(project, { client, ...harness("none").opts });
    expect(calls).toHaveLength(1);
    expect(result.critiqued).toBe(false);
    expect(result.versions).toHaveLength(1);
  });

  it("keeps the previous draft when a review cannot be applied", async () => {
    const { project, list } = planProject();
    const nonsense = weak("nope");
    const { client } = fakeClient([{ input: { shots: list.shots } }, review([nonsense]), review([nonsense]), review([nonsense])]);
    const h = harness();
    const result = await planShotList(project, { client, ...h.opts });
    expect(result.versions).toHaveLength(1);
    expect(result.note).toMatch(/could not be applied.*kept the previous draft/);
    expect(h.annotated).toHaveLength(1);
  });
});

describe("applyCritique and reference frames", () => {
  it("names unknown or repeated shots", () => {
    const { project, list } = planProject();
    const r = applyCritique(project, list, { summary: "x", weakest: [weak("zzz"), weak("b3"), weak("b3")] as never });
    expect(r.problems.join("\n")).toMatch(/There is no shot "zzz"/);
    expect(r.problems.join("\n")).toMatch(/Shot b3 appears twice/);
  });

  it("picks 4-6 reference frames, spread across the set", () => {
    const frames = Array.from({ length: 12 }, (_, i) => png(i));
    const picked = pickReferenceFrames(frames);
    expect(picked.length).toBeGreaterThanOrEqual(4);
    expect(picked.length).toBeLessThanOrEqual(6);
    expect(picked[0]).toBe(frames[0]);
    expect(picked.at(-1)).toBe(frames[11]);
    expect(pickReferenceFrames(frames.slice(0, 3))).toHaveLength(3);
    expect(pickReferenceFrames(undefined)).toEqual([]);
  });
});

describe("runPlanJob", () => {
  function store(over: Partial<PlanStore> = {}) {
    const { project } = planProject();
    const log: string[] = [];
    let finished: Parameters<PlanStore["finishJob"]>[1] | undefined;
    const s: PlanStore = {
      claimJob: async () => ({ projectId: "p1", voiceRunId: "r1" }),
      hasNewerPlanJob: async () => false,
      loadProject: async () => project,
      saveVersion: async () => {
        log.push("save");
        return log.filter((l) => l === "save").length;
      },
      annotate: async () => undefined,
      renderStills: async (_p, _v) => null,
      finishJob: async (_id, outcome) => void (finished = outcome),
      ...over,
    };
    return { s, log, finished: () => finished };
  }

  it("claims, plans, saves, and finishes the job with the versions", async () => {
    const { list } = planProject();
    const { client } = fakeClient([{ input: { shots: list.shots } }]);
    const t = store();
    const outcome = await runPlanJob("j1", { store: t.s, client });
    expect(outcome).toEqual({ status: "done", result: { versions: [1], final_version: 1, critiqued: false } satisfies PlanJobResult });
    expect(t.finished()).toEqual({ status: "succeeded", result: { versions: [1], final_version: 1, critiqued: false } });
  });

  it("does nothing when the job was already taken", async () => {
    const t = store({ claimJob: async () => null });
    expect(await runPlanJob("j1", { store: t.s, client: fakeClient([]).client })).toEqual({ status: "skipped" });
    expect(t.finished()).toBeUndefined();
  });

  it("cancels itself, before calling the model, when a newer plan job exists", async () => {
    const { client, calls } = fakeClient([]);
    const t = store({ hasNewerPlanJob: async () => true });
    expect(await runPlanJob("j1", { store: t.s, client })).toEqual({ status: "superseded" });
    expect(calls).toHaveLength(0);
    expect(t.finished()).toEqual({ status: "canceled" });
  });

  it("marks the job failed with the reason and rethrows", async () => {
    const t = store({ loadProject: async () => Promise.reject(new Error("The voice has no hook_C take.")) });
    await expect(runPlanJob("j1", { store: t.s, client: fakeClient([]).client })).rejects.toThrow(/no hook_C take/);
    expect(t.finished()).toEqual({ status: "failed", error: "The voice has no hook_C take." });
  });
});
