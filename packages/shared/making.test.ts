import { describe, expect, it } from "vitest";
import { makingOf, upsertRow } from "./making";
import type { JobEventRow } from "./render-view";

const row = (type: string, status: string, minute: number, over: Partial<JobEventRow> = {}): JobEventRow => ({
  id: `${type}-${minute}`,
  type,
  status,
  created_at: `2026-12-23T10:${String(minute).padStart(2, "0")}:00.000Z`,
  ...(type === "render" ? { payload: { kind: "draft" } } : {}),
  ...over,
});
const first = { status: "approved", revision_rounds: 0 } as const;
const ad = { ...first, purpose: "spec_ad" } as const;
const again = { status: "approved", revision_rounds: 1 } as const;
const final = { status: "rendering", revision_rounds: 0 } as const;

const made = [row("voice", "succeeded", 1), row("plan", "succeeded", 2), row("sound", "succeeded", 3), row("render", "succeeded", 4), row("qa", "succeeded", 5)];

describe("a video drawn from a shot list, the first time", () => {
  it("starts at the voice, before there is any job", () => {
    expect(makingOf(ad, [])).toEqual({ steps: ["Voice", "Pictures", "Sound", "Video"], done: 0, label: "Recording the voice…", failed: false });
  });

  it.each([
    [[row("voice", "succeeded", 1), row("plan", "running", 2)], 1, "Planning the pictures…"],
    [made.slice(0, 2), 2, "Adding music and sound effects…"],
    [[...made.slice(0, 2), row("render", "running", 4, { payload: { kind: "draft" }, progress: { label: "Drawing shot 3 of 12", done: 3, total: 12 } })], 3, "Drawing shot 3 of 12"],
    [made.slice(0, 4), 3, "Checking the video…"],
    [made, 3, "Done. It is on its way to Review."],
  ])("follows its steps", (rows, done, label) => {
    expect(makingOf(ad, rows)).toMatchObject({ done, label, failed: false });
  });

  it.each([
    [[row("voice", "failed", 1)], 0],
    [[made[0]!, row("plan", "failed", 2)], 1],
    [[...made.slice(0, 2), row("sound", "failed", 3)], 2],
    [[...made.slice(0, 3), row("render", "failed", 4)], 3],
  ])("says at which step it stopped", (rows, done) => {
    expect(makingOf(ad, rows)).toMatchObject({ done, failed: true });
  });
});

describe("a video sent back with notes", () => {
  it("does not take the version before for the new one", () => {
    const rows = [...made, row("revise", "running", 10, { progress: { label: "Changing the words", done: 0, total: 0 } })];
    expect(makingOf(again, rows)).toEqual({ steps: ["Your notes", "Sound", "Video"], done: 0, label: "Changing the words", failed: false });
    expect(makingOf(again, [...made, row("revise", "succeeded", 10)])).toMatchObject({ done: 1, label: "Adding music and sound effects…" });
    expect(makingOf(again, [...made, row("revise", "succeeded", 10), row("sound", "succeeded", 11)])).toMatchObject({ done: 2, label: "Drawing the video…" });
  });

  it("says so when the notes could not be worked in", () => {
    expect(makingOf(again, [...made, row("revise", "failed", 10)])).toMatchObject({ done: 0, failed: true });
  });
});

describe("a film", () => {
  const film = (status: string, minute: number, work = "build", progress?: { label: string; done: number; total: number }) => row("render", status, minute, { payload: { kind: "draft", film: { do: work } }, progress });
  const steps = ["Voice", "Animation", "Last check"];

  it.each([
    ["no job yet", [], 0, "Recording the voice…"],
    ["the voice", [row("voice", "running", 1)], 0, "Recording the voice…"],
    ["the hand-over", [row("voice", "succeeded", 1), row("plan", "succeeded", 2)], 1, "Getting ready to animate…"],
    ["the queue", [row("voice", "succeeded", 1), film("queued", 3)], 1, "Waiting for a free render worker…"],
    ["the build", [row("voice", "succeeded", 1), film("running", 3, "build", { label: "Drawing the scenes", done: 0, total: 2 })], 1, "Drawing the scenes"],
    ["the second look", [row("voice", "succeeded", 1), film("running", 3, "build", { label: "Fresh eyes", done: 1, total: 2 })], 2, "Fresh eyes"],
    ["the end", [row("voice", "succeeded", 1), film("succeeded", 3)], 2, "Done. It is on its way to Review."],
  ])("follows %s", (_, rows, done, label) => {
    expect(makingOf(first, rows)).toEqual({ steps, done, label, failed: false });
  });
  it("replaces an old video without mistaking its rows for this one", () => {
    expect(makingOf(first, [...made, row("plan", "succeeded", 20), film("running", 21)])).toMatchObject({ steps, done: 1 });
  });
  it("says when it stopped", () => {
    expect(makingOf(first, [row("voice", "succeeded", 1), film("failed", 3)])).toMatchObject({ done: 1, failed: true });
  });
  it("goes straight from the notes to a check when it is changed", () => {
    const rows = [film("succeeded", 3), row("revise", "succeeded", 10), film("running", 11, "revise", { label: "Working in your notes", done: 0, total: 2 })];
    expect(makingOf(again, rows)).toEqual({ steps: ["Your notes", "Last check"], done: 0, label: "Working in your notes", failed: false });
  });
});

describe("the final", () => {
  it("follows only the final render", () => {
    expect(makingOf(final, made)).toMatchObject({ steps: ["Final video", "Last check"], done: 0, label: "Starting the final video…" });
    const at = (status: string) => makingOf(final, [...made, row("render", status, 20, { payload: { kind: "final" } })]);
    expect(at("queued")).toMatchObject({ done: 0, label: "Waiting for a free render worker…" });
    expect(at("running")).toMatchObject({ done: 0, label: "Making the final video…" });
    expect(at("succeeded")).toMatchObject({ done: 1 });
    expect(at("failed")).toMatchObject({ done: 0, failed: true });
  });
});

it("keeps what a live update leaves out", () => {
  const rows = upsertRow([row("render", "running", 4)], { ...row("render", "succeeded", 4), payload: null });
  expect(rows).toEqual([expect.objectContaining({ status: "succeeded", payload: { kind: "draft" } })]);
  expect(upsertRow(rows, row("qa", "queued", 5))).toHaveLength(2);
});
