import type Anthropic from "@anthropic-ai/sdk";
import { hookPart, type ShotList, type WhatChanged } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { describeNote } from "../revise/context";
import { reviseNotes } from "../revise/revise-notes";
import { applyRevision, shotStage, type Revision } from "../revise/revise-shot-list";
import { ReviseError, runReviseJob } from "../revise/run-revise-job";
import type { LineEdit, ReviseNote, ReviseProject, ReviseStore, ReviseVoice } from "../revise/types";
import { fakeClient } from "./fake-client";
import { planProject } from "./planner-fixtures";

const { project, list } = planProject();
const pack = { styleSlug: project.styleSlug, pack: project.pack };
const light = (value = "night") => [{ op: "replace" as const, path: "/light", value }];

const bodyStart = (hook: "A" | "B") => list.hookLength[hook]!;
const pin = (id: string, over: Partial<ReviseNote> = {}): ReviseNote => ({
  id, renderId: "r-A", shotId: "b3", hook: "A", kind: "pin", text: "make the light warmer", frame: bodyStart("A") + 40, x: 0.2, y: 0.8, w: null, h: null, object: "guy", ...over,
});
const remake = (id: string, shotId = "b4"): ReviseNote => ({ id, renderId: "r-B", shotId, hook: "B", kind: "shot", text: "Remake this shot.", frame: 0, x: 0.5, y: 0.5, w: null, h: null, object: null });

const revision = (over: Partial<Revision> = {}): Revision => ({ summary: "Made b3 night.", changes: [{ shot_id: "b3", note_ids: ["n1"], what: "It is night now.", patch: light() }], skipped: [], ...over });

describe("describeNote", () => {
  it("says where the pin is, how far into the shot, and what is under it", () => {
    const text = describeNote(list, pin("n1"));
    const b3 = list.shots.find((s) => s.id === "b3")!;
    const into = (40 / list.fps - b3.start).toFixed(1);
    expect(text).toBe(`- n1: shot b3, ${Math.max(0, Number(into)).toFixed(1)} s in, pin at bottom left of the frame, on "guy": "make the light warmer"`);
  });
  it("says how big the circle is", () => {
    expect(describeNote(list, pin("n1", { x: 0.5, y: 0.5, w: 0.25, h: 0.1, object: null }))).toMatch(/circled an area 25% wide and 10% high, centred at the middle of the frame: /);
    expect(describeNote(list, pin("n1", { x: 0.5, y: 0.5, w: 1, h: 1, object: null }))).toMatch(/no place in the picture marked, so it can be about the whole video: /);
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
    expect(applyRevision(pack, list, [pin("n1")], revision({ changes: [{ shot_id: "b3", note_ids: ["zzz"], what: "It is night now.", patch: light() }] })).problems.join(" ")).toMatch(/There is no note "zzz"/);
    expect(applyRevision(pack, list, [pin("n1")], revision({ changes: [{ shot_id: "b4", note_ids: ["n1"], what: "It is night now.", patch: light() }] })).problems).toEqual(["Note n1 is about shot b3, not b4."]);
  });

  it("rejects unknown shots, shots listed twice, and patches that do not apply", () => {
    const one = [pin("n1")];
    expect(applyRevision(pack, list, one, revision({ changes: [{ shot_id: "zz", note_ids: ["n1"], what: "It is night now.", patch: light() }] })).problems[0]).toMatch(/There is no shot "zz"/);
    const twice = revision({ changes: [{ shot_id: "b3", note_ids: ["n1"], what: "It is night now.", patch: light() }, { shot_id: "b3", note_ids: [], what: "It is night now.", patch: light() } as never] });
    expect(applyRevision(pack, list, one, twice).problems.join(" ")).toMatch(/appears twice/);
    expect(applyRevision(pack, list, one, revision({ changes: [{ shot_id: "b3", note_ids: ["n1"], what: "It is night now.", patch: [{ op: "replace", path: "/start", value: 0 }] }] })).problems[0]).toMatch(/cannot be changed/);
  });

  it("rejects a patch that breaks the catalog (an id that does not exist)", () => {
    const r = applyRevision(pack, list, [pin("n1")], revision({ changes: [{ shot_id: "b3", note_ids: ["n1"], what: "It is night now.", patch: light("made-up-light") }] }));
    expect(r.list).toBeUndefined();
    expect(r.problems.length).toBeGreaterThan(0);
  });
});

describe("shotStage", () => {
  const notes = [pin("n1"), remake("n2")];
  const answer = { summary: "Made b3 night, asked for something else on b4.", changes: [{ shot_id: "b3", note_ids: ["n1"], what: "It is night now.", patch: light() }], skipped: [{ note_id: "n2", reason: "Nothing else fits here." }] };
  const run = (client: ReturnType<typeof fakeClient>["client"], over = {}) => shotStage({ project: pack, list, notes, client, ...over });

  it("sends the notes with the style's cached rules, and returns the patched list", async () => {
    const { client, calls } = fakeClient([{ input: answer }]);
    const r = await run(client);
    expect(r.list.shots.find((x) => x.id === "b3")!.light).toBe("night");
    expect(r.applied).toEqual(["n1"]);
    expect(r.items).toEqual([{ kind: "shot", text: "It is night now.", shot_ids: ["b3"], note_ids: ["n1"] }]);
    expect(r.skipped).toEqual([{ note_id: "n2", reason: "Nothing else fits here." }]);
    expect(r.summary).toMatch(/Made b3 night/);

    const system = calls[0]!.system as Anthropic.TextBlockParam[];
    expect(system.slice(0, 3).every((b) => b.cache_control?.type === "ephemeral")).toBe(true);
    expect(system[3]!.text).toMatch(/Revising a draft from the user's notes/);
    const prompt = JSON.stringify(calls[0]!.messages);
    expect(prompt).toMatch(/n1: shot b3/);
    expect(prompt).toMatch(/n2: whole shot b4/);
  });

  it("shows the model the frame with the circle on it", async () => {
    const { client, calls } = fakeClient([{ input: answer }]);
    await run(client, { stills: new Map([["n1", { mediaType: "image/jpeg", data: new Uint8Array([1, 2]) }]]) });
    const content = calls[0]!.messages[0]!.content as Anthropic.ContentBlockParam[];
    expect(content.map((c) => c.type)).toEqual(["text", "image", "text"]);
  });

  it("feeds the problems back when the first answer forgets a note, then uses the fixed one", async () => {
    const { client, calls } = fakeClient([{ input: { ...answer, skipped: [] } }, { input: answer }]);
    const r = await run(client);
    expect(calls).toHaveLength(2);
    expect(JSON.stringify(calls[1]!.messages)).toMatch(/Note n2 is not handled/);
    expect(r.applied).toEqual(["n1"]);
  });

  it("changes nothing when every note is skipped, or when no answer passes the rules", async () => {
    const none = await run(fakeClient([{ input: { summary: "Nothing to do.", changes: [], skipped: [{ note_id: "n1", reason: "No such thing." }, { note_id: "n2", reason: "Same." }] } }]).client);
    expect(none).toMatchObject({ list, applied: [], items: [] });
    expect(none.skipped).toHaveLength(2);
    const bad = { input: { ...answer, skipped: [] } };
    const failed = await run(fakeClient([bad, bad, bad]).client);
    expect(failed.list).toBe(list);
    expect(failed.skipped.map((x) => x.reason)).toEqual([expect.stringMatching(/another way/), expect.stringMatching(/another way/)]);
  });
});

// ---------------------------------------------------------------- every kind --
const full: ReviseProject = {
  ...pack,
  list,
  version: 1,
  script: [{ line: list.captions.filter((c) => !c.part).map((c) => c.w).join(" ") }],
  hooks: project.hooks,
};
const classes = (o: Record<string, string>) => ({ input: { notes: Object.entries(o).map(([note_id, c]) => ({ note_id, class: c, why: "clear" })) } });

/** Says hooks again: the same words and length, so the cuts still fit. */
function fakeVoice() {
  const said: LineEdit[] = [];
  const kept: string[][] = [];
  const voice: ReviseVoice = {
    respeak: async (edits) => {
      said.push(...edits);
      return {
        failed: [],
        parts: edits.map((e) => {
          const letter = e.part.slice(5) as "A";
          const frames = list.hookLength[letter]!;
          return { part: e.part, frames, words: list.captions.filter((c) => c.part === hookPart(letter)).map((c) => ({ w: `${c.w}!`, s: c.s, e: c.e })), regions: [{ from: 0, to: frames, newFrom: 0, newTo: frames }] };
        }),
      };
    },
    commit: async (parts) => void kept.push(parts),
  };
  return { voice, said, kept };
}

describe("reviseNotes", () => {
  const hookShot = list.shots.find((x) => x.part === "hook_A")!;
  const words = pin("n1", { shotId: hookShot.id, frame: 3, text: "ask if it is true" });
  const music = pin("n2", { text: "different music, calmer" });
  const picture = pin("n3");

  it("works words, sound and picture into one new version", async () => {
    const v = fakeVoice();
    const { client, calls } = fakeClient([
      classes({ n1: "script", n2: "global", n3: "shot" }),
      { input: { edits: [{ target: "hook:A", text: "Is this true", note_ids: ["n1"] }], skipped: [] } },
      { input: { summary: "Night.", changes: [{ shot_id: "b3", note_ids: ["n3"], what: "It is night now.", patch: light() }], skipped: [] } },
      { input: { new_sound: "Calmer music.", note_ids: ["n2"], skipped: [] } },
    ]);
    const labels: string[] = [];
    const r = await reviseNotes(full, [words, music, picture], { client, voice: v.voice, onProgress: (l) => void labels.push(l) });
    expect(calls).toHaveLength(4);
    expect(r.applied.sort()).toEqual(["n1", "n2", "n3"]);
    expect(r.skipped).toEqual([]);
    expect(v.said).toEqual([{ part: "hook_A", text: "Is this true", noteIds: ["n1"] }]);
    expect(r.respoken).toEqual(["hook_A"]);
    expect(r.soundRequest).toBe("Calmer music.");
    expect(r.list!.captions.find((c) => c.part === "hook_A")!.w).toMatch(/!$/);
    expect(r.list!.shots.find((x) => x.id === "b3")!.light).toBe("night");
    expect(r.items.map((i) => i.text)).toEqual(['Hook A now says "Is this true".', "It is night now.", "New sound: Calmer music."]);
    expect(labels).toEqual(["Saying the new line", "Changing the pictures"]);
  });

  it("does what it can and says why not for the rest", async () => {
    const { client } = fakeClient([
      classes({ n1: "script", n3: "shot" }),
      { input: { summary: "Night.", changes: [{ shot_id: "b3", note_ids: ["n3"], what: "It is night now.", patch: light() }], skipped: [] } },
    ]);
    const r = await reviseNotes(full, [words, picture], { client, stillAt: async () => Promise.reject(new Error("no ffmpeg")) });
    expect(r.applied).toEqual(["n3"]);
    expect(r.skipped).toEqual([{ note_id: "n1", reason: expect.stringMatching(/not available/) }]);
  });

  it("asks nobody when there are no notes", async () => {
    const none = fakeClient([]);
    expect((await reviseNotes(full, [], { client: none.client })).list).toBeNull();
    expect(none.calls).toHaveLength(0);
  });
});

describe("runReviseJob", () => {
  const render: WhatChanged["render"] = { shots: 9, redrawn: 1, reused: 8, shot_ids: ["b3"] };
  const countRedrawn = () => () => render;
  function store(over: Partial<ReviseStore> & { notes?: ReviseNote[]; claimed?: boolean } = {}) {
    const order: string[] = [];
    const saved: { list: ShotList; note: string; changes: WhatChanged }[] = [];
    const applied: string[][] = [];
    const finished: unknown[] = [];
    const { notes, claimed, ...rest } = over;
    const s: ReviseStore = {
      claimJob: async () => (claimed === false ? null : { projectId: "p1", payload: { shot_list_version: 1, note_ids: ["n1", "n2"] } }),
      loadProject: async () => full,
      loadNotes: async () => notes ?? [pin("n1"), remake("n2")],
      saveVersion: async (_p, l, note, changes) => (order.push("version"), saved.push({ list: l, note, changes }), 2),
      markApplied: async (ids) => void applied.push(ids),
      setProgress: async (_id, label) => void order.push(label),
      finishJob: async (_id, outcome) => void finished.push(outcome),
      ...rest,
    };
    return { s, saved, applied, finished, order };
  }
  const night = { shot_id: "b3", note_ids: ["n1"], what: "It is night now.", patch: light() };
  const answer = { summary: "Made it night.", changes: [night], skipped: [{ note_id: "n2", reason: "No other take fits." }] };

  it("saves the next version with what changed, marks the applied notes and finishes", async () => {
    const t = store();
    const out = await runReviseJob("j1", { store: t.s, countRedrawn, client: fakeClient([classes({ n1: "shot" }), { input: answer }]).client });
    const changes: WhatChanged = {
      from_version: 1,
      summary: "Made it night.",
      items: [{ kind: "shot", text: "It is night now.", shot_ids: ["b3"], note_ids: ["n1"] }],
      skipped: [{ note_id: "n2", note: "Remake this shot.", reason: "No other take fits." }],
      render,
    };
    expect(out).toEqual({ status: "done", projectId: "p1", result: { version: 2, applied: 1, skipped: [{ note_id: "n2", reason: "No other take fits." }], changes } });
    expect(t.saved[0]).toMatchObject({ note: "Applied 1 note: Made it night.", changes });
    expect(t.applied).toEqual([["n1"]]);
    expect(t.finished).toEqual([{ status: "succeeded", result: expect.objectContaining({ version: 2 }) }]);
  });

  it("stores the new voice before the version that needs it", async () => {
    const hookShot = list.shots.find((x) => x.part === "hook_A")!;
    const t = store({ notes: [pin("n1", { shotId: hookShot.id, frame: 3, text: "ask if it is true" })] });
    const v = fakeVoice();
    const voice: ReviseVoice = { ...v.voice, commit: async () => void t.order.push("voice") };
    const { client } = fakeClient([classes({ n1: "script" }), { input: { edits: [{ target: "hook:A", text: "Is this true", note_ids: ["n1"] }], skipped: [] } }]);
    await runReviseJob("j1", { store: t.s, countRedrawn, client, voiceFor: () => voice });
    expect(t.order).toEqual(["Reading your notes", "Saying the new line", "voice", "version"]);
  });

  it("does nothing when another run has the job", async () => {
    const t = store({ claimed: false });
    expect(await runReviseJob("j1", { store: t.s, countRedrawn })).toEqual({ status: "skipped" });
    expect(t.finished).toEqual([]);
  });

  it("fails with the reasons, and saves no version, when no note can be applied", async () => {
    const t = store();
    const all = { summary: "None.", changes: [], skipped: [{ note_id: "n1", reason: "No such light." }, { note_id: "n2", reason: "Nothing to change." }] };
    const run = runReviseJob("j1", { store: t.s, countRedrawn, client: fakeClient([classes({ n1: "shot" }), { input: all }]).client });
    await expect(run).rejects.toThrow(new ReviseError("No such light. Nothing to change."));
    expect(t.saved).toEqual([]);
    expect(t.applied).toEqual([]);
    expect(t.finished).toEqual([{ status: "failed", error: "No such light. Nothing to change." }]);
  });

  it("fails clearly when the notes are no longer open", async () => {
    const t = store({ notes: [] });
    await expect(runReviseJob("j1", { store: t.s, countRedrawn })).rejects.toBeInstanceOf(ReviseError);
    expect(t.finished).toEqual([{ status: "failed", error: expect.stringMatching(/no longer open/) }]);
  });
});
