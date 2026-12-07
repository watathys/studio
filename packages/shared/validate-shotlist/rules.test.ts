import { describe, expect, it } from "vitest";
import type { ShotList } from "../schemas/shotlist/shotlist";
import { validateShotList, type ShotListRule } from "./index";
import { PACK, shot, validShotList, withShot } from "./fixtures";

const errorsOf = (list: ShotList, rule: ShotListRule, pack = PACK) => validateShotList(list, pack).filter((e) => e.rule === rule);
const body = (list: ShotList) => list.shots.filter((s) => s.part === "body");
const withoutBody = (list: ShotList) => list.shots.filter((s) => s.part !== "body");

describe("body pace", () => {
  it("passes the fixture (1.2 s per shot)", () => {
    expect(errorsOf(validShotList(), "body-pace")).toEqual([]);
  });

  it("flags a body that is cut too slowly", () => {
    const list = validShotList();
    const slow = { ...list, shots: [...withoutBody(list), shot("s1", "body", 0, 3.5, { set: "cafe" }), shot("s2", "body", 3.5, 7, { set: "office" }), shot("s3", "body", 7, 10.5, { set: "street" })] };
    const [error] = errorsOf(slow, "body-pace");
    expect(error!.message).toMatch(/averages 3\.50 s per shot \(3 shots in 10\.50 s\); aim for 1\.2-1\.6 s, so about 8 shots/);
  });

  it("flags a body that is cut too fast", () => {
    const list = validShotList();
    const fast = { ...list, shots: [...withoutBody(list), ...Array.from({ length: 12 }, (_, i) => shot(`f${i}`, "body", i * 0.8, (i + 1) * 0.8))] };
    expect(errorsOf(fast, "body-pace")).toHaveLength(1);
  });

  it("flags a body shot under 0.5 s", () => {
    expect(errorsOf(validShotList(), "body-shot-too-short")).toEqual([]);
    const list = withShot(withShot(validShotList(), "b2", { end: 1.3 }), "b3", { start: 1.3 });
    expect(errorsOf(list, "body-shot-too-short")[0]!.message).toMatch(/Shot b2 \(body\) is only 0\.30 s long/);
  });
});

describe("hooks", () => {
  it("flags a hook with fewer than 3 shots", () => {
    const list = validShotList();
    const two = { ...list, shots: list.shots.filter((s) => s.id !== "C3").map((s) => (s.id === "C2" ? { ...s, end: 3 } : s)) };
    const [error] = errorsOf(two, "hook-shot-count");
    expect(error!.message).toMatch(/^hook_C has 2 shots; a hook is 3-4 quick cuts/);
  });

  it("flags a hook with more than 4 shots, and accepts 4", () => {
    const list = validShotList();
    const hookA = (n: number) =>
      Array.from({ length: n }, (_, i) =>
        shot(`A${i + 1}`, "hook_A", (i * 3) / n, ((i + 1) * 3) / n, {
          set: i % 2 ? "cafe" : "office",
          camera: { move: ["push", "pull", "orbit", "track", "tilt"][i]!, framing: i % 2 ? "medium" : "wide", intensity: 0.3 },
        }),
      );
    const withN = (n: number): ShotList => ({ ...list, shots: [...list.shots.filter((s) => s.part !== "hook_A"), ...hookA(n)] });
    expect(errorsOf(withN(5), "hook-shot-count")).toHaveLength(1);
    expect(errorsOf(withN(4), "hook-shot-count")).toEqual([]);
  });

  it("flags a hook that spreads over three sets", () => {
    const [error] = errorsOf(withShot(validShotList(), "B1", { set: "street" }), "hook-one-world"); // B is office, cafe, office
    expect(error!.message).toMatch(/hook_B uses 3 sets \("street", "cafe", "office"\)/);
  });
});

describe("cuts on words", () => {
  it("accepts a cut exactly on a word and up to 3 frames before it", () => {
    const list = validShotList();
    const exact = withShot(withShot(list, "b2", { start: 1.05, end: 2 }), "b1", { end: 1.05 });
    expect(errorsOf(exact, "cut-on-word")).toEqual([]);
    const early = withShot(withShot(list, "b2", { start: 0.95, end: 2 }), "b1", { end: 0.95 });
    expect(errorsOf(early, "cut-on-word")).toEqual([]); // 0.10 s = 3 frames before the word at 1.05
  });

  it("flags a cut more than 3 frames early, or after its word", () => {
    const list = validShotList();
    const tooEarly = withShot(withShot(list, "b2", { start: 0.9, end: 2 }), "b1", { end: 0.9 });
    const [error] = errorsOf(tooEarly, "cut-on-word");
    expect(error!.message).toMatch(/Shot b2 \(body\) starts at 0\.90 s, not on a word\..*"word1" starts at 1\.05 s.*between 0\.95 s and 1\.05 s/);
    const late = withShot(withShot(list, "b2", { start: 1.2, end: 2 }), "b1", { end: 1.2 });
    expect(errorsOf(late, "cut-on-word")).toHaveLength(1);
  });

  it("does not check the first shot of a part, or a part with no captions", () => {
    const list = validShotList();
    expect(errorsOf(list, "cut-on-word")).toEqual([]);
    const noCaptions = { ...list, captions: list.captions.filter((c) => c.part !== "hook_A") };
    const shifted = withShot(withShot(noCaptions, "A2", { start: 0.77 }), "A1", { end: 0.77 });
    expect(errorsOf(shifted, "cut-on-word")).toEqual([]);
  });
});

describe("body coverage", () => {
  it("flags a body that ends before the voice does", () => {
    const list = validShotList();
    const short = { ...list, captions: list.captions.map((c) => (c.w === "word9" ? { ...c, e: 12.5 } : c)) };
    expect(errorsOf(short, "body-coverage")[0]!.message).toMatch(/end at 12\.00 s but the voice runs to 12\.50 s/);
  });

  it("flags a body that trails on long after the voice", () => {
    const list = validShotList();
    const long = { ...list, captions: list.captions.map((c) => (c.w === "word9" ? { ...c, e: 9 } : c)) };
    expect(errorsOf(long, "body-coverage")[0]!.message).toMatch(/3\.00 s after the voice ends/);
  });
});

describe("flat light", () => {
  const pack = { catalog: { ...PACK.catalog, lights: [...PACK.catalog.lights, { id: "flat-noon", description: "Noon." }] } };

  it("flags a flat noon light and offers the warm ones", () => {
    const [error] = errorsOf(withShot(validShotList(), "b2", { light: "flat-noon" }), "flat-light", pack);
    expect(error!.message).toMatch(/uses flat light "flat-noon".*"day", "golden", "night"/);
  });

  it("does not flag a light just because its description says 'flat'", () => {
    const soft = { catalog: { ...PACK.catalog, lights: [{ id: "day", description: "Soft daylight; never flat noon." }, ...PACK.catalog.lights.slice(1)] } };
    expect(errorsOf(validShotList(), "flat-light", soft)).toEqual([]);
  });
});

describe("empty frames", () => {
  it("flags a wide or medium shot with one character and nothing else", () => {
    const [error] = errorsOf(withShot(validShotList(), "b2", { crowd: undefined }), "empty-frame");
    expect(error!.message).toMatch(/Shot b2 \(body\) is too empty for a wide shot \(density 1, needs 3\)/);
  });

  it("accepts a second character plus a prop, or two props, instead of a crowd", () => {
    const two = {
      cast: [shot("x", "body", 0, 1).cast[0]!, { char: "ben", pose: "rest", face: "neutral", at: [1, 1] as [number, number] }],
      props: [{ id: "mug", at: [1, 1] as [number, number] }],
    };
    expect(errorsOf(withShot(validShotList(), "b2", { crowd: undefined, ...two }), "empty-frame")).toEqual([]);
    const props = { props: [{ id: "mug", at: [1, 1] as [number, number] }, { id: "phone", at: [0, 1] as [number, number] }] };
    expect(errorsOf(withShot(validShotList(), "b2", { crowd: undefined, ...props }), "empty-frame")).toEqual([]);
  });

  it("asks close shots for 2 and lets inserts be bare", () => {
    const close = withShot(validShotList(), "b5", { crowd: undefined });
    expect(errorsOf(close, "empty-frame")).toHaveLength(1); // density 1 < 2
    const insert = withShot(validShotList(), "b5", { crowd: undefined, cast: [], camera: { move: "push", framing: "insert", intensity: 0.3 } });
    expect(errorsOf(insert, "empty-frame")).toEqual([]);
  });
});

describe("cast size", () => {
  it("allows 3 characters and flags 4", () => {
    const member = (n: number) => ({ char: "ada", pose: "rest", face: "neutral", at: [n, 0] as [number, number] });
    expect(errorsOf(withShot(validShotList(), "b2", { cast: [member(0), member(1), member(2)] }), "cast-size")).toEqual([]);
    const [error] = errorsOf(withShot(validShotList(), "b2", { cast: [member(0), member(1), member(2), member(3)] }), "cast-size");
    expect(error!.message).toMatch(/has 4 characters; the limit is 3\. Background people go in "crowd"/);
  });
});

describe("camera intensity", () => {
  const strong = (list: ShotList, ids: string[]) => ids.reduce((l, id) => withShot(l, id, { camera: { ...l.shots.find((s) => s.id === id)!.camera, intensity: 1 } }), list);

  it("allows one big moment", () => {
    expect(errorsOf(strong(validShotList(), ["b6"]), "camera-intensity")).toEqual([]);
  });

  it("flags two", () => {
    const [error] = errorsOf(strong(validShotList(), ["b6", "b8"]), "camera-intensity");
    expect(error!.shots).toEqual(["b6", "b8"]);
    expect(error!.message).toMatch(/2 shots have camera intensity above 0\.6/);
  });
});

describe("runs of close-ups", () => {
  it("flags a close next to an insert", () => {
    const list = withShot(validShotList(), "b6", { camera: { move: "orbit", framing: "insert", intensity: 0.3 } }); // b5 is close
    const [error] = errorsOf(list, "close-run");
    expect(error!.shots).toEqual(["b5", "b6"]);
  });
});

describe("transitions", () => {
  it("flags a whip inside one set and a match across two", () => {
    const whip = withShot(validShotList(), "b2", { set: "street", transition: "whip" });
    expect(errorsOf(whip, "transition-mismatch")[0]!.message).toMatch(/Shot b2 uses a whip but stays in set "street"/);
    const match = withShot(validShotList(), "b2", { transition: "match" }); // b1 street, b2 cafe
    expect(errorsOf(match, "transition-mismatch")[0]!.message).toMatch(/uses "match" but changes set from "street" to "cafe"/);
  });

  it("accepts a whip between places and a match inside one set", () => {
    expect(errorsOf(withShot(validShotList(), "b2", { transition: "whip" }), "transition-mismatch")).toEqual([]);
    expect(errorsOf(withShot(validShotList(), "b2", { set: "street", transition: "match" }), "transition-mismatch")).toEqual([]);
  });

  it("ignores the transition of a part's first shot", () => {
    expect(errorsOf(withShot(validShotList(), "b1", { transition: "match" }), "transition-mismatch")).toEqual([]);
  });
});

describe("the body helper", () => {
  it("fixture body has ten shots", () => {
    expect(body(validShotList())).toHaveLength(10);
  });
});
