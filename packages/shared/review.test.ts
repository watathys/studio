import { describe, expect, it } from "vitest";
import type { JobView } from "./render-view";
import {
  clampFrame,
  defaultCompare,
  formatTime,
  frameAtTime,
  frameOfMediaTime,
  mapNoteFrame,
  noteCountsByShot,
  normalizePoint,
  notesForHook,
  pickVersion,
  reviewActivity,
  pinsNear,
  seekTime,
  shotAt,
  stepFrame,
  circleAround,
  CircleNoteSchema,
  isWholeFrame,
  WHOLE_FRAME,
  type ReviewNote,
  type ReviewTimeline,
} from "./review";

// Hook A is 90 frames long, hook B 60: the same body (b1, b2) starts at 90 under A and at 60 under B.
const tl = (hook: "A" | "B", hookFrames: number): ReviewTimeline => ({
  hook,
  fps: 30,
  hookFrames,
  totalFrames: hookFrames + 120,
  shots: [
    { id: `${hook}1`, a: 0, b: hookFrames, part: `hook_${hook}` },
    { id: "b1", a: hookFrames, b: hookFrames + 60, part: "body" },
    { id: "b2", a: hookFrames + 60, b: hookFrames + 120, part: "body" },
  ],
});
const timelines = { A: tl("A", 90), B: tl("B", 60) };

const note = (id: string, over: Partial<ReviewNote> = {}): ReviewNote => ({
  id, renderId: "ra", hook: "A", frame: 100, x: 0.5, y: 0.5, w: null, h: null, shotId: "b1", objectId: null, note: "n", kind: "pin", status: "open",
  createdAt: `2026-12-03T10:00:0${id.length}.000Z`, ...over,
});

describe("frames and time", () => {
  it("seeks to the middle of a frame and reads it back", () => {
    for (const f of [0, 1, 29, 364]) {
      expect(frameAtTime(seekTime(f, 30), 30)).toBe(f);
      expect(frameOfMediaTime(f / 30, 30)).toBe(f);
    }
  });
  it("steps one frame and stays inside the video", () => {
    expect(stepFrame(10, 1, 100)).toBe(11);
    expect(stepFrame(0, -1, 100)).toBe(0);
    expect(stepFrame(99, 1, 100)).toBe(99);
    expect(clampFrame(500, 100)).toBe(99);
    expect(clampFrame(-3, 100)).toBe(0);
  });
  it("formats a time", () => {
    expect(formatTime(0, 30)).toBe("0:00.0");
    expect(formatTime(364, 30)).toBe("0:12.1");
    expect(formatTime(1900, 30)).toBe("1:03.3");
  });
  it("normalises a click inside the frame and clamps outside", () => {
    const box = { left: 100, top: 50, width: 200, height: 400 };
    expect(normalizePoint(200, 250, box)).toEqual({ x: 0.5, y: 0.5 });
    expect(normalizePoint(0, 9999, box)).toEqual({ x: 0, y: 1 });
    expect(normalizePoint(5, 5, { left: 0, top: 0, width: 0, height: 0 })).toEqual({ x: 0, y: 0 });
  });
});

describe("shots", () => {
  it("finds the shot on screen, with the first and last as the edges", () => {
    expect(shotAt(timelines.A, 0)?.id).toBe("A1");
    expect(shotAt(timelines.A, 89)?.id).toBe("A1");
    expect(shotAt(timelines.A, 90)?.id).toBe("b1");
    expect(shotAt(timelines.A, 9999)?.id).toBe("b2");
  });
});

describe("notes", () => {
  it("moves a body note by the difference in hook length, and keeps it inside its shot", () => {
    const n = note("a", { hook: "A", frame: 100 }); // 10 frames into b1 under hook A
    expect(mapNoteFrame(n, timelines.A, timelines.B)).toBe(70); // 10 frames into b1 under hook B
    expect(mapNoteFrame({ ...n, frame: 149 }, timelines.A, timelines.B)).toBe(119);
    expect(mapNoteFrame(n, timelines.A, timelines.A)).toBe(100);
  });

  it("does not show a hook note on another hook", () => {
    const n = note("a", { shotId: "A1", frame: 10 });
    expect(mapNoteFrame(n, timelines.A, timelines.B)).toBeNull();
    expect(notesForHook([n], timelines, "B")).toEqual([]);
    expect(notesForHook([n], timelines, "A")).toHaveLength(1);
  });

  it("lists a hook's notes in video order, pins numbered in the order they were dropped", () => {
    const notes = [
      note("a", { frame: 130, createdAt: "2026-12-03T10:00:01Z" }), // dropped first, later in the video
      note("bb", { frame: 95, createdAt: "2026-12-03T10:00:02Z" }),
      note("ccc", { kind: "shot", frame: 90, shotId: "b1", createdAt: "2026-12-03T10:00:03Z" }),
      note("dddd", { frame: 20, shotId: "A1", createdAt: "2026-12-03T10:00:04Z" }),
    ];
    const mine = notesForHook(notes, timelines, "A");
    expect(mine.map((n) => [n.id, n.pin])).toEqual([["dddd", 3], ["ccc", null], ["bb", 2], ["a", 1]]);
  });

  it("shows a note written on hook A under hook B, flagged as not its own", () => {
    const onB = notesForHook([note("a", { frame: 100 })], timelines, "B");
    expect(onB).toHaveLength(1);
    expect(onB[0]).toMatchObject({ frame: 70, own: false, pin: 1 });
  });

  it("counts open notes per shot and finds the pins near a frame", () => {
    const notes = notesForHook(
      [note("a"), note("bb", { status: "applied" }), note("ccc", { shotId: "b2", frame: 160 }), note("dddd", { kind: "shot", frame: 90 })],
      timelines,
      "A",
    );
    expect(noteCountsByShot(notes)).toEqual({ b1: 2, b2: 1 });
    expect(pinsNear(notes, 102).map((n) => n.id).sort()).toEqual(["a", "bb"]);
    expect(pinsNear(notes, 90)).toEqual([]); // the shot note has no pin
  });
});

describe("versions", () => {
  it("picks the asked-for version if it has a video, else the newest", () => {
    expect(pickVersion([1, 2, 3], 2)).toBe(2);
    expect(pickVersion([1, 2, 3], 9)).toBe(3);
    expect(pickVersion([1, 3], null)).toBe(3);
    expect(pickVersion([], 1)).toBeNull();
  });
  it("compares with the version before, or the next when there is none", () => {
    expect(defaultCompare([1, 2, 3], 3)).toBe(2);
    expect(defaultCompare([1, 3], 3)).toBe(1);
    expect(defaultCompare([1, 2], 1)).toBe(2);
    expect(defaultCompare([4], 4)).toBeNull();
  });
});

describe("reviewActivity", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  const job = (over: Partial<JobView>): JobView => ({ id: "j", type: "render", status: "running", createdAt: "2026-12-03T11:50:00Z", progress: null, error: null, kind: "draft", result: null, ...over });
  const revise = (over = {}) => ({ id: "r", status: "running" as const, createdAt: "2026-12-03T11:40:00Z", error: null, label: null, ...over });

  it("is idle when nothing is running", () => {
    expect(reviewActivity([job({ status: "succeeded" })], revise({ status: "succeeded" }), now)).toEqual({ busy: false, label: null, failed: null });
  });
  it("says it is applying notes, then follows the render the revise job started", () => {
    expect(reviewActivity([], revise(), now)).toMatchObject({ busy: true, label: "Applying your notes…" });
    const draw = job({ progress: { label: "Rendering draft: shot 12 of 28", done: 12, total: 28 } });
    expect(reviewActivity([draw], revise({ status: "succeeded" }), now)).toMatchObject({ busy: true, label: "Rendering draft: shot 12 of 28" });
  });
  it("shows what the revise job says it is doing", () => {
    expect(reviewActivity([], revise({ label: "Speaking the new line 3" }), now).label).toBe("Speaking the new line 3");
    expect(reviewActivity([], revise({ status: "queued", label: "ignored" }), now).label).toBe("Applying your notes: waiting to start");
  });
  it("ignores a job that has been 'running' for hours (a crash)", () => {
    expect(reviewActivity([job({ createdAt: "2026-12-03T08:00:00Z" })], null, now).busy).toBe(false);
  });
  it("reports a failed revise job until something newer happens", () => {
    expect(reviewActivity([], revise({ status: "failed", error: "no notes" }), now).failed).toBe("no notes");
    expect(reviewActivity([job({ status: "succeeded", createdAt: "2026-12-03T11:55:00Z" })], revise({ status: "failed" }), now).failed).toBeNull();
  });
});

describe("circles", () => {
  it("puts a circle around what was drawn", () => {
    const c = circleAround([{ x: 0.2, y: 0.3 }, { x: 0.4, y: 0.25 }, { x: 0.5, y: 0.45 }, { x: 0.22, y: 0.32 }]);
    expect(c?.x).toBeCloseTo(0.35);
    expect(c?.y).toBeCloseTo(0.35);
    expect(c?.w).toBeCloseTo(0.3);
    expect(c?.h).toBeCloseTo(0.2);
  });

  it("takes a click, or a shaky one, as no circle", () => {
    expect(circleAround([])).toBeNull();
    expect(circleAround([{ x: 0.5, y: 0.5 }])).toBeNull();
    expect(circleAround([{ x: 0.5, y: 0.5 }, { x: 0.505, y: 0.51 }])).toBeNull();
  });

  it("makes a flat line tall enough to see", () => {
    expect(circleAround([{ x: 0.2, y: 0.5 }, { x: 0.6, y: 0.5 }])?.h).toBeCloseTo(0.06);
  });

  it("knows a note about no place in particular", () => {
    expect(isWholeFrame(WHOLE_FRAME)).toBe(true);
    expect(isWholeFrame({ w: null, h: null })).toBe(false);
  });

  it("refuses a circle without a size", () => {
    const at = { render: "7f3b2a10-5c1d-4e8f-9a2b-0c1d2e3f4a5b", frame: 12, x: 0.5, y: 0.5 };
    expect(CircleNoteSchema.safeParse({ ...at, w: 0.2, h: 0.1 }).success).toBe(true);
    expect(CircleNoteSchema.safeParse({ ...at, w: 0, h: 0.1 }).success).toBe(false);
    expect(CircleNoteSchema.safeParse(at).success).toBe(false);
  });
});
