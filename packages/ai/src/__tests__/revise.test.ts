import type Anthropic from "@anthropic-ai/sdk";
import type { ReviseJobResult, ShotList } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { applyRevision, describeNote, reviseShotList, type Revision } from "../revise/revise-shot-list";
import { runReviseJob } from "../revise/run-revise-job";
import type { ReviseNote, ReviseStore } from "../revise/types";
import { fakeClient } from "./fake-client";
import { planProject } from "./planner-fixtures";

const { project, list } = planProject();
const pack = { styleSlug: project.styleSlug, pack: project.pack };
const light = (value = "night") => [{ op: "replace" as const, path: "/light", value }];

const bodyStart = (hook: "A" | "B") => list.hookLength[hook]!;
const pin = (id: string, over: Partial<ReviseNote> = {}): ReviseNote => ({
  id, shotId: "b3", hook: "A", kind: "pin", text: "make the light warmer", frame: bodyStart("A") + 40, x: 0.2, y: 0.8, object: "guy", ...over,
});
const remake = (id: string, shotId = "b4"): ReviseNote => ({ id, shotId, hook: "B", kind: "shot", text: "Remake this shot.", frame: 0, x: 0.5, y: 0.5, object: null });

const revision = (over: Partial<Revision> = {}): Revision => ({ summary: "Made b3 night.", changes: [{ shot_id: "b3", note_ids: ["n1"], patch: light() }], skipped: [], ...over });

describe("describeNote", () => {
  it("says where the pin is, how far into the shot, and what is under it", () => {
    const text = describeNote(list, pin("n1"));
    const b3 = list.shots.find((s) => s.id === "b3")!;
    const into = (40 / list.fps - b3.start).toFixed(1);
    expect(text).toBe(`- n1: shot b3, ${Math.max(0, Number(into)).toFixed(1)} s in, pin at bottom left of the frame, on "guy": "make the light warmer"`);
  });
  it("describes a whole-shot note without a position", () => {
    expect(describeNote(list, remake("n2"))).toBe('- n2: whole shot b4: "Remake this shot."');
  });
});

describe("applyRevision", () => {
  it("patches the named shots and leaves the rest", () => {
    const r = applyRevision(pack, list, [pin("n1")], revision());
    expect(r.problems).toEqual([]);
    expect(r.list!.shots.find((s) => s.id === "b3")!.light).toBe("night");
    expect(r.list!.shots.filter((s) => s.id !== "b3")).toEqual(list.shots.filter((s) => s.id !== "b3"));
    expect(r.list!.captions).toEqual(list.captions);
  });

  it("accepts a revision that only skips notes", () => {
    const r = applyRevision(pack, list, [pin("n1")], revision({ changes: [], skipped: [{ note_id: "n1", reason: "No such light." }] }));
    expect(r).toEqual({ problems: [] });
  });

  it("tells the model about notes it forgot, doubled, invented, or put on the wrong shot", () => {
    const notes = [pin("n1"), remake("n2")];
    expect(applyRevision(pack, list, notes, revision()).problems).toEqual(['Note n2 is not handled: put it in a change or in "skipped".']);
    expect(applyRevision(pack, list, [pin("n1")], revision({ skipped: [{ note_id: "n1", reason: "x" }] })).problems).toEqual(["Note n1 appears 2 times; it belongs in one place."]);
    expect(applyRevision(pack, list, [pin("n1")], revision({ changes: [{ shot_id: "b3", note_ids: ["zzz"], patch: light() }] })).problems.join(" ")).toMatch(/There is no note "zzz"/);
    expect(applyRevision(pack, list, [pin("n1")], revision({ changes: [{ shot_id: "b4", note_ids: ["n1"], patch: light() }] })).problems).toEqual(["Note n1 is about shot b3, not b4."]);
  });

  it("rejects unknown shots, shots listed twice, and patches that do not apply", () => {
    const one = [pin("n1")];
    expect(applyRevision(pack, list, one, revision({ changes: [{ shot_id: "zz", note_ids: ["n1"], patch: light() }] })).problems[0]).toMatch(/There is no shot "zz"/);
    const twice = revision({ changes: [{ shot_id: "b3", note_ids: ["n1"], patch: light() }, { shot_id: "b3", note_ids: [], patch: light() } as never] });
    expect(applyRevision(pack, list, one, twice).problems.join(" ")).toMatch(/appears twice/);
    expect(applyRevision(pack, list, one, revision({ changes: [{ shot_id: "b3", note_ids: ["n1"], patch: [{ op: "replace", path: "/start", value: 0 }] }] })).problems[0]).toMatch(/cannot be changed/);
  });

  it("rejects a patch that breaks the catalog (an id that does not exist)", () => {
    const r = applyRevision(pack, list, [pin("n1")], revision({ changes: [{ shot_id: "b3", note_ids: ["n1"], patch: light("made-up-light") }] }));
    expect(r.list).toBeUndefined();
    expect(r.problems.length).toBeGreaterThan(0);
  });
});

describe("reviseShotList", () => {
  const notes = [pin("n1"), remake("n2")];
  const answer = { summary: "Made b3 night, asked for something else on b4.", changes: [{ shot_id: "b3", note_ids: ["n1"], patch: light() }], skipped: [{ note_id: "n2", reason: "Nothing else fits here." }] };

  it("sends the notes with the style's cached rules, and returns the patched list", async () => {
    const { client, calls } = fakeClient([{ input: answer }]);
    const r = await reviseShotList(pack, list, notes, { client });
    expect(r.list!.shots.find((s) => s.id === "b3")!.light).toBe("night");
    expect(r.applied).toEqual(["n1"]);
    expect(r.skipped).toEqual([{ note_id: "n2", reason: "Nothing else fits here." }]);
    expect(r.summary).toMatch(/Made b3 night/);

    const system = calls[0]!.system as Anthropic.TextBlockParam[];
    expect(system.slice(0, 3).every((b) => b.cache_control?.type === "ephemeral")).toBe(true);
    expect(system[3]!.text).toMatch(/Revising a draft from the user's notes/);
    const prompt = JSON.stringify(calls[0]!.messages);
    expect(prompt).toMatch(/n1: shot b3/);
    expect(prompt).toMatch(/n2: whole shot b4/);
  });

  it("feeds the problems back when the first answer forgets a note, then uses the fixed one", async () => {
    const { client, calls } = fakeClient([{ input: { ...answer, skipped: [] } }, { input: answer }]);
    const r = await reviseShotList(pack, list, notes, { client });
    expect(calls).toHaveLength(2);
    expect(JSON.stringify(calls[1]!.messages)).toMatch(/Note n2 is not handled/);
    expect(r.list).not.toBeNull();
  });

  it("gives back no list when every note is skipped, and does not call the model with no notes", async () => {
    const { client } = fakeClient([{ input: { summary: "Nothing to do.", changes: [], skipped: [{ note_id: "n1", reason: "No such thing." }, { note_id: "n2", reason: "Same." }] } }]);
    const r = await reviseShotList(pack, list, notes, { client });
    expect(r.list).toBeNull();
    expect(r.skipped).toHaveLength(2);
    const none = fakeClient([]);
    expect((await reviseShotList(pack, list, [], { client: none.client })).list).toBeNull();
    expect(none.calls).toHaveLength(0);
  });
});

describe("runReviseJob", () => {
  function store(over: Partial<ReviseStore> & { notes?: ReviseNote[]; claimed?: boolean } = {}) {
    const saved: { list: ShotList; note: string }[] = [];
    const applied: string[][] = [];
    const finished: unknown[] = [];
    const s: ReviseStore = {
      claimJob: async () => (over.claimed === false ? null : { projectId: "p1", payload: { shot_list_version: 1, note_ids: ["n1", "n2"] } }),
      loadStyle: async () => pack,
      loadList: async () => list,
      loadNotes: async () => over.notes ?? [pin("n1"), remake("n2")],
      saveVersion: async (_p, l, note) => (saved.push({ list: l, note }), 2),
      markApplied: async (ids) => void applied.push(ids),
      finishJob: async (_id, outcome) => void finished.push(outcome),
      ...over,
    };
    return { s, saved, applied, finished };
  }
  const answer = { summary: "Made b3 night.", changes: [{ shot_id: "b3", note_ids: ["n1"], patch: light() }], skipped: [{ note_id: "n2", reason: "No other take fits." }] };

  it("saves the next version, marks the applied notes and finishes with the result", async () => {
    const t = store();
    const out = await runReviseJob("j1", { store: t.s, client: fakeClient([{ input: answer }]).client });
    const result: ReviseJobResult = { version: 2, applied: 1, skipped: [{ note_id: "n2", reason: "No other take fits." }] };
    expect(out).toEqual({ status: "done", projectId: "p1", result });
    expect(t.saved).toHaveLength(1);
    expect(t.saved[0]!.note).toBe("Applied 1 note: Made b3 night.");
    expect(t.applied).toEqual([["n1"]]);
    expect(t.finished).toEqual([{ status: "succeeded", result }]);
  });

  it("does nothing when another run has the job", async () => {
    const t = store({ claimed: false });
    expect(await runReviseJob("j1", { store: t.s })).toEqual({ status: "skipped" });
    expect(t.finished).toEqual([]);
  });

  it("fails with the reasons, and saves no version, when no note can be applied", async () => {
    const t = store();
    const all = { summary: "None.", changes: [], skipped: [{ note_id: "n1", reason: "No such light." }, { note_id: "n2", reason: "Nothing to change." }] };
    await expect(runReviseJob("j1", { store: t.s, client: fakeClient([{ input: all }]).client })).rejects.toThrow(/could not be turned into changes. No such light. Nothing to change./);
    expect(t.saved).toEqual([]);
    expect(t.applied).toEqual([]);
    expect(t.finished).toEqual([{ status: "failed", error: "The notes could not be turned into changes. No such light. Nothing to change." }]);
  });

  it("fails clearly when the notes are no longer open", async () => {
    const t = store({ notes: [] });
    await expect(runReviseJob("j1", { store: t.s })).rejects.toThrow(/no longer open/);
    expect(t.finished).toEqual([{ status: "failed", error: expect.stringMatching(/no longer open/) }]);
  });
});
