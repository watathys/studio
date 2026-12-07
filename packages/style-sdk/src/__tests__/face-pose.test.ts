import { describe, expect, it } from "vitest";
import { FACE_PARAMS, POSE_PARAMS, faceParams, poseParams } from "../face-pose";
import { DEFAULT_FACES, DEFAULT_POSES } from "../defaults";
import { makeCues } from "../compose/Captions";

describe("faces and poses", () => {
  it("has numbers for every default face and pose", () => {
    for (const f of DEFAULT_FACES) expect(FACE_PARAMS[f.id], f.id).toBeDefined();
    for (const p of DEFAULT_POSES) expect(POSE_PARAMS[p.id], p.id).toBeDefined();
  });
  it("falls back to neutral and rest for ids it does not know", () => {
    expect(faceParams("custom")).toBe(FACE_PARAMS.neutral);
    expect(poseParams("custom")).toBe(POSE_PARAMS.rest);
  });
});

describe("caption cues", () => {
  const w = (text: string, s: number, e: number) => ({ w: text, s, e });
  it("rides short words with the next word and swaps on each cue", () => {
    const cues = makeCues([w("In", 0, 0.1), w("nineteen", 0.12, 0.5), w("seventy", 0.52, 0.9), w("four.", 0.92, 1.3)], 30);
    expect(cues.map((c) => c.text)).toEqual(["In nineteen", "seventy", "four."]);
    expect(cues[0]!.a).toBe(0);
    for (let i = 1; i < cues.length; i++) expect(cues[i]!.a).toBeGreaterThanOrEqual(cues[i - 1]!.b - 1);
  });
  it("clears after a long pause instead of holding the word", () => {
    const [a] = makeCues([w("Wait", 0, 0.4), w("what", 5, 5.3)], 30);
    expect(a!.b).toBeLessThan(5 * 30);
  });
});
