import { describe, expect, it } from "vitest";
import { splitIdeas } from "./ideas";

const batch = (created_at: string, ...slots: number[]) => slots.map((slot) => ({ slot, created_at }));
const slots = (ideas: { slot: number }[]) => ideas.map((i) => i.slot);

describe("splitIdeas", () => {
  it("shows the newest batch, best first, and keeps the rest for later", () => {
    const { now, earlier } = splitIdeas([...batch("2026-12-28", 0, 1), ...batch("2026-12-29", 4, 2, 3)]);
    expect(slots(now)).toEqual([2, 3, 4]);
    expect(slots(earlier)).toEqual([0, 1]);
  });

  it("goes back to the batch before when the newest is done", () => {
    expect(slots(splitIdeas(batch("2026-12-28", 0, 1)).now)).toEqual([0, 1]);
  });

  it("never shows more than four, also from the bigger batches of before", () => {
    const { now, earlier } = splitIdeas(batch("2026-12-28", 0, 1, 2, 3, 4, 5));
    expect(slots(now)).toEqual([0, 1, 2, 3]);
    expect(slots(earlier)).toEqual([4, 5]);
  });

  it("has nothing to show without ideas", () => {
    expect(splitIdeas([])).toEqual({ now: [], earlier: [] });
  });
});
