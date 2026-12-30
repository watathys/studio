import { describe, expect, it } from "vitest";
import { AdMomentSchema, adCuts, type AdMoment } from "./spec-ad";

describe("a moment of an ad", () => {
  const cut = { clip: "11111111-1111-4111-8111-111111111111", path: "b/1.mp4", width: 100, height: 100, at: 0, box: [0, 0, 10, 10] as [number, number, number, number] };
  const at = { x: 540, y: 900, w: 100, h: 100 };
  const moment: AdMoment = {
    beats: 4, bg: ["#ffffff", "#eeeeee"],
    elements: [{ kind: "box", id: "card", ...at, fill: "#112233", radius: 8 }, { kind: "image", id: "map", ...at, cut, radius: 0, clear: "white" }],
  };
  it("names every file it cuts pieces out of", () => {
    expect(AdMomentSchema.parse(moment)).toEqual(moment);
    expect(adCuts(moment)).toEqual([cut]);
  });
  it.each([
    ["a drawing that is not a path", { kind: "path", id: "logo", ...at, d: "url(https://x.y)", size: 24, color: "#000000" }],
    ["a colour that is not one", { kind: "box", id: "card", ...at, fill: "red", radius: 0 }],
    ["an object without pieces", { kind: "solid", id: "phone", ...at, parts: [] }],
    ["an id with a space", { kind: "box", id: "my card", ...at, fill: "#112233", radius: 0 }],
  ])("refuses %s", (_, element) => expect(AdMomentSchema.safeParse({ ...moment, elements: [element] }).success).toBe(false));
});
