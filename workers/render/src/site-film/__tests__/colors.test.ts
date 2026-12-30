import { describe, expect, it } from "vitest";
import { commonest, lookFrom } from "../colors";

type Rgb = [number, number, number];
const picture = (...parts: [Rgb, number][]) => Uint8Array.from(parts.flatMap(([c, n]) => Array.from({ length: n }, () => c).flat()));
const [WHITE, TEAL, PURPLE, RED]: Rgb[] = [[255, 255, 255], [20, 184, 166], [147, 51, 234], [220, 30, 30]] as Rgb[];

describe("the colours of a client's site", () => {
  it("are its two strongest, not the white around them", () => {
    expect(lookFrom([picture([WHITE!, 900], [TEAL!, 60], [PURPLE!, 40])])).toEqual({ theme: "light", page: "#ffffff", colors: ["#14b8a6", "#9333ea"] });
  });
  it("leave out what covers next to nothing", () => {
    expect(lookFrom([picture([WHITE!, 9900], [TEAL!, 99], [RED!, 1])]).colors).toEqual(["#14b8a6", "#14b8a6"]);
  });
  it("count a button that is on one page only", () => {
    const plain = picture([WHITE!, 940], [TEAL!, 60]);
    expect(lookFrom([plain, plain, picture([WHITE!, 997], [PURPLE!, 3])]).colors).toEqual(["#14b8a6", "#9333ea"]);
  });
  it("are grey for a site without any, and dark for a dark one", () => {
    expect(lookFrom([picture([WHITE!, 100])])).toEqual({ theme: "light", page: "#ffffff", colors: ["#374151", "#9ca3af"] });
    expect(lookFrom([picture([[12, 12, 18], 900], [TEAL!, 50])]).theme).toBe("dark");
  });
  it("see a button through its label", () => {
    expect(commonest([...Array<Rgb>(70).fill(PURPLE!), ...Array<Rgb>(30).fill(WHITE!)])).toEqual(PURPLE);
    expect(commonest([])).toBeNull();
  });
});
