import { describe, expect, it } from "vitest";
import { ShotListSchema, type Shot, type ShotList } from "../schemas/shotlist/shotlist";
import { errorMessages, validateShotList, type ShotListRule } from "./index";
import { PACK, shot, validShotList, withHookCount, withShot } from "./fixtures";

const errorsOf = (list: ShotList, rule: ShotListRule) => validateShotList(list, PACK).filter((e) => e.rule === rule);

describe("the fixture", () => {
  it("passes the schema and every rule", () => {
    const list = validShotList();
    expect(ShotListSchema.safeParse(list).success).toBe(true);
    expect(errorMessages(validateShotList(list, PACK))).toEqual([]);
  });
});

describe("a video with fewer than five hooks", () => {
  it.each([1, 3])("passes the schema and every rule with %i hook(s)", (count) => {
    const list = withHookCount(validShotList(), count);
    expect(ShotListSchema.safeParse(list).success).toBe(true);
    expect(errorMessages(validateShotList(list, PACK))).toEqual([]);
  });

  it("does not ask for a hook the video does not have", () => {
    const list = withHookCount(validShotList(), 3);
    expect(errorsOf(list, "hook-length")).toEqual([]);
  });

  it("flags shots of a hook that hookLength does not list", () => {
    const three = withHookCount(validShotList(), 3);
    const stray = { ...three, shots: [...three.shots, shot("D1", "hook_D", 0, 3, { set: "cafe", camera: { move: "tilt", framing: "wide", intensity: 0.3 } })] };
    expect(errorsOf(stray, "hook-length")[0]!.message).toMatch(/hook_D has shots but hookLength has no hook D/);
  });

  it("rejects hookLength with a gap, or no hooks", () => {
    const list = validShotList();
    expect(ShotListSchema.safeParse({ ...list, hookLength: { A: 90, C: 90 } }).success).toBe(false);
    expect(ShotListSchema.safeParse({ ...list, hookLength: {} }).success).toBe(false);
    expect(ShotListSchema.safeParse({ ...list, hookLength: { A: 90 } }).success).toBe(true);
  });
});

describe("unknown ids", () => {
  const cases: [string, Parameters<typeof withShot>[2], RegExp][] = [
    ["set", { set: "moon" }, /unknown set "moon"/],
    ["light", { light: "disco" }, /unknown light "disco"/],
    ["crowd", { crowd: "aliens" }, /unknown crowd "aliens"/],
    ["camera move", { camera: { move: "teleport", framing: "wide", intensity: 0.3 } }, /unknown camera move "teleport"/],
    ["character", { cast: [{ char: "zed", pose: "rest", face: "neutral", at: [0, 0] }] }, /unknown character "zed"/],
    ["pose", { cast: [{ char: "ada", pose: "moonwalk", face: "neutral", at: [0, 0] }] }, /unknown pose for ada "moonwalk"/],
    ["face", { cast: [{ char: "ada", pose: "rest", face: "smize", at: [0, 0] }] }, /unknown face for ada "smize"/],
    ["held prop", { cast: [{ char: "ada", pose: "rest", face: "neutral", holds: "sword", at: [0, 0] }] }, /unknown held prop for ada "sword"/],
    ["prop", { props: [{ id: "ufo", at: [1, 1] }] }, /unknown prop "ufo"/],
  ];

  it.each(cases)("flags an unknown %s and lists the valid ones", (_what, over, message) => {
    const errors = errorsOf(withShot(validShotList(), "b2", over), "unknown-id");
    expect(errors).toHaveLength(1);
    expect(errors[0]!.message).toMatch(message);
    expect(errors[0]!.message).toMatch(/Shot b2 \(body\)/);
    expect(errors[0]!.message).toMatch(/Valid \w+: "/);
    expect(errors[0]!.shots).toEqual(["b2"]);
  });

  it("accepts every known id", () => {
    const list = withShot(validShotList(), "b2", {
      crowd: "diners",
      props: [{ id: "mug", at: [1, 1] }],
      cast: [{ char: "ben", pose: "present", face: "happy", holds: "phone", at: [1, 2] }],
    });
    expect(errorsOf(list, "unknown-id")).toEqual([]);
  });

  it("flags a duplicate shot id", () => {
    const list = withShot(validShotList(), "b2", { id: "b1" });
    expect(errorsOf(list, "duplicate-shot-id")).toHaveLength(1);
  });
});

describe("gaps and overlaps", () => {
  it("flags a gap between two shots", () => {
    const list = withShot(validShotList(), "b3", { start: 2.5 });
    const [error, ...rest] = errorsOf(list, "timing-gap");
    expect(rest).toEqual([]);
    expect(error!.message).toMatch(/body: gap of 0\.50 s between shot b2 \(ends 2\.00 s\) and shot b3 \(starts 2\.50 s\)/);
    expect(error!.shots).toEqual(["b2", "b3"]);
  });

  it("flags an overlap between two shots", () => {
    const list = withShot(validShotList(), "b3", { start: 1.6 });
    const [error] = errorsOf(list, "timing-overlap");
    expect(error!.message).toMatch(/body: shot b3 starts at 1\.60 s, 0\.40 s before shot b2 ends \(2\.00 s\)/);
  });

  it("flags a part that does not start at 0", () => {
    const list = withShot(validShotList(), "b1", { start: 0.4 });
    const [error] = errorsOf(list, "timing-gap");
    expect(error!.message).toMatch(/shot b1 starts at 0\.40 s; the first shot must start at 0/);
  });

  it("flags gaps and overlaps inside a hook too", () => {
    const list = withShot(validShotList(), "C2", { start: 1.3 });
    expect(errorsOf(list, "timing-gap")[0]!.message).toMatch(/^hook_C: gap of 0\.30 s/);
  });

  it("sorts shots by time, so array order does not matter", () => {
    const list = validShotList();
    expect(errorMessages(validateShotList({ ...list, shots: [...list.shots].reverse() }, PACK))).toEqual([]);
  });

  it("ignores float noise below a millisecond", () => {
    const list = withShot(withShot(validShotList(), "b1", { end: 0.3 + 0.7 }), "b2", { start: 0.1 + 0.9 });
    expect(errorsOf(list, "timing-gap")).toEqual([]);
    expect(errorsOf(list, "timing-overlap")).toEqual([]);
  });

  it("flags a missing body", () => {
    const list = validShotList();
    const noBody = { ...list, shots: list.shots.filter((s) => s.part !== "body") };
    expect(errorsOf(noBody, "part-empty")).toHaveLength(1);
  });
});

describe("shots over 4 s", () => {
  it("flags a shot longer than 4 s", () => {
    const list = validShotList();
    const long = { ...list, shots: [...list.shots.filter((s) => s.part !== "body"), shot("big", "body", 0, 4.5, { set: "cafe", camera: { move: "tilt", framing: "wide", intensity: 0.3 } })] };
    const [error] = errorsOf(long, "shot-too-long");
    expect(error!.message).toMatch(/Shot big \(body\) is 4\.50 s long; the limit is 4 s/);
  });

  it("allows exactly 4 s", () => {
    const list = validShotList();
    const exact = { ...list, shots: [...list.shots.filter((s) => s.part !== "body"), shot("four", "body", 0, 4, { set: "cafe", camera: { move: "tilt", framing: "wide", intensity: 0.3 } })] };
    expect(errorsOf(exact, "shot-too-long")).toEqual([]);
  });
});

describe("hook length", () => {
  it("flags a hook shorter than hookLength", () => {
    const list = withShot(validShotList(), "B3", { end: 2.5 });
    const [error] = errorsOf(list, "hook-length");
    expect(error!.message).toMatch(/hook_B runs 2\.50 s but hookLength\.B is 90 frames \(3\.00 s\)/);
  });

  it("flags a hook longer than hookLength", () => {
    const list = withShot(validShotList(), "E3", { end: 3.5 });
    expect(errorsOf(list, "hook-length")[0]!.message).toMatch(/hook_E runs 3\.50 s/);
  });

  it("uses each hook's own hookLength", () => {
    const list = validShotList();
    const custom = { ...list, hookLength: { ...list.hookLength, D: 75 } };
    const [error] = errorsOf(custom, "hook-length");
    expect(error!.message).toMatch(/hook_D runs 3\.00 s but hookLength\.D is 75 frames \(2\.50 s\)/);
    const fitted = withShot(custom, "D3", { end: 2.5 });
    expect(errorsOf(fitted, "hook-length")).toEqual([]);
  });

  it("flags a hook with no shots", () => {
    const list = validShotList();
    const noC = { ...list, shots: list.shots.filter((s) => s.part !== "hook_C") };
    expect(errorsOf(noC, "hook-length")[0]!.message).toMatch(/hook_C has no shots/);
  });
});

describe("same set twice in a row", () => {
  it("flags consecutive shots in one set", () => {
    const list = withShot(validShotList(), "b2", { set: "street" }); // b1 is street
    const [error] = errorsOf(list, "same-set");
    expect(error!.message).toMatch(/Shots b1 and b2 \(body\) are both in set "street"/);
    expect(error!.shots).toEqual(["b1", "b2"]);
  });

  it("allows it when the second shot's transition is 'match'", () => {
    const list = withShot(validShotList(), "b2", { set: "street", transition: "match" });
    expect(errorsOf(list, "same-set")).toEqual([]);
  });

  it("does not treat cut or whip as a match", () => {
    for (const transition of ["cut", "whip"] as const) {
      expect(errorsOf(withShot(validShotList(), "b2", { set: "street", transition }), "same-set")).toHaveLength(1);
    }
  });

  it("checks inside hooks", () => {
    expect(errorsOf(withShot(validShotList(), "A2", { set: "office" }), "same-set")[0]!.message).toMatch(/\(hook_A\)/);
  });

  it("checks the cut from the last hook shot into the first body shot", () => {
    const list = withShot(validShotList(), "b1", { set: "office" }); // every hook ends in office
    const errors = errorsOf(list, "same-set");
    expect(errors).toHaveLength(5);
    expect(errors[0]!.message).toMatch(/\(hook_A into body\)/);
    expect(errorsOf(withShot(list, "b1", { transition: "match" }), "same-set")).toEqual([]);
  });
});

describe("same camera move or framing twice in a row", () => {
  it("flags the same camera move back to back", () => {
    const list = withShot(validShotList(), "b2", { camera: { move: "track", framing: "wide", intensity: 0.3 } }); // b1 is track
    const [error] = errorsOf(list, "same-camera-move");
    expect(error!.message).toMatch(/Shots b1 and b2 \(body\) both use camera move "track"/);
  });

  it("does not let a match transition excuse the same move", () => {
    const list = withShot(validShotList(), "b2", { transition: "match", camera: { move: "track", framing: "wide", intensity: 0.3 } });
    expect(errorsOf(list, "same-camera-move")).toHaveLength(1);
  });

  it("flags the same framing back to back", () => {
    const list = withShot(validShotList(), "b2", { camera: { move: "push", framing: "medium", intensity: 0.3 } }); // b1 is medium
    const [error] = errorsOf(list, "same-framing");
    expect(error!.message).toMatch(/Shots b1 and b2 \(body\) both use "medium" framing/);
  });

  it("checks the hook-into-body cut", () => {
    const list = withShot(validShotList(), "b1", { camera: { move: "orbit", framing: "wide", intensity: 0.3 } }); // every hook ends orbit + wide
    const intoBody = (rule: ShotListRule) => errorsOf(list, rule).filter((e) => e.message.includes("into body"));
    expect(intoBody("same-camera-move")).toHaveLength(5);
    expect(intoBody("same-framing")).toHaveLength(5);
  });

  it("allows a repeat with a different shot in between", () => {
    const list = withShot(validShotList(), "b3", { camera: { move: "track", framing: "medium", intensity: 0.3 } }); // b1 is track + medium, b2 between
    expect(errorsOf(list, "same-camera-move")).toEqual([]);
    expect(errorsOf(list, "same-framing")).toEqual([]);
  });
});

describe("close and insert share", () => {
  const withFramings = (framings: ("wide" | "medium" | "close" | "insert")[]): ShotList => {
    const list = validShotList();
    const ids = list.shots.map((s) => s.id);
    // Alternate wide/medium everywhere, then drop close/insert framings onto chosen shots.
    let shots: Shot[] = list.shots.map((s, i) => ({ ...s, camera: { ...s.camera, framing: i % 2 ? "wide" : "medium" } }));
    framings.forEach((f, k) => {
      const i = k * 2 + 1; // odd indexes only: neighbours stay wide/medium
      shots = shots.map((s) => (s.id === ids[i] ? { ...s, camera: { ...s.camera, framing: f } } : s));
    });
    return { ...list, shots };
  };

  it("passes exactly 30% (25 shots is not a multiple, so use 20)", () => {
    const list = validShotList();
    const twenty = { ...list, shots: list.shots.slice(0, 20) }; // 5 hooks x 3 + 5 body = 20 shots
    const six = twenty.shots.map((s, i) => ({ ...s, camera: { ...s.camera, framing: [1, 3, 5, 7, 9, 11].includes(i) ? ("close" as const) : i % 2 ? ("wide" as const) : ("medium" as const) } }));
    expect(errorsOf({ ...twenty, shots: six }, "close-framing-share")).toEqual([]); // 6 of 20 = 30%
    const seven = six.map((s, i) => (i === 13 ? { ...s, camera: { ...s.camera, framing: "insert" as const } } : s));
    const [error] = errorsOf({ ...twenty, shots: seven }, "close-framing-share"); // 7 of 20 = 35%
    expect(error!.message).toMatch(/7 of 20 shots \(35%\) are close or insert framings; the limit is 30%/);
  });

  it("counts close and insert together", () => {
    const list = withFramings(["close", "insert", "close", "insert", "close", "insert", "close", "insert"]); // 8 of 25 = 32%
    expect(errorsOf(list, "close-framing-share")).toHaveLength(1);
  });

  it("passes a list with few close-ups", () => {
    expect(errorsOf(withFramings(["close", "insert"]), "close-framing-share")).toEqual([]);
  });
});

describe("first caption word", () => {
  it("flags a part whose first word does not start at 0", () => {
    const list = validShotList();
    const late = { ...list, captions: list.captions.map((c) => (c.part === "hook_B" ? { ...c, s: 0.4, e: 0.6 } : c)) };
    const [error] = errorsOf(late, "first-caption");
    expect(error!.message).toMatch(/hook_B: the first caption word "Is" starts at 0\.40 s; the first spoken word must be on frame 0/);
  });

  it("flags a late body caption (part defaults to body)", () => {
    const list = validShotList();
    const late = { ...list, captions: list.captions.map((c) => (!c.part ? { ...c, s: c.s + 0.5, e: c.e + 0.5 } : c)) };
    expect(errorsOf(late, "first-caption")[0]!.message).toMatch(/^body:/);
  });

  it("looks at the earliest word, whatever the array order", () => {
    const list = validShotList();
    expect(errorsOf({ ...list, captions: [...list.captions].reverse() }, "first-caption")).toEqual([]);
  });

  it("passes when every part starts on 0", () => {
    expect(errorsOf(validShotList(), "first-caption")).toEqual([]);
  });
});

describe("reporting", () => {
  it("returns every problem at once, as sentences", () => {
    let list = withShot(validShotList(), "b2", { set: "moon" });
    list = withShot(list, "b3", { start: 2.5 });
    const messages = errorMessages(validateShotList(list, PACK));
    expect(messages.length).toBeGreaterThanOrEqual(2);
    expect(messages.every((m) => typeof m === "string" && m.length > 10)).toBe(true);
  });
});
