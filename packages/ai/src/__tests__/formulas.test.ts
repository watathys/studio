import { describe, expect, it } from "vitest";
import { HOOK_FORMULAS, HOOK_RUBRIC } from "../../hookFormulas";
import { MIN_TESTED_HOOKS, leadFormulas, rankFormulas } from "../hooks/playbook";

describe("formula bank", () => {
  it("has unique names and examples", () => {
    const names = HOOK_FORMULAS.map((f) => f.name);
    expect(new Set(names).size).toBe(names.length);
    expect(HOOK_FORMULAS.every((f) => f.example.length > 0 && f.pattern.length > 0)).toBe(true);
  });

  it("has a 5-point rubric", () => {
    expect(HOOK_RUBRIC).toHaveLength(5);
  });

  it("only gates Why Is X? behind a condition", () => {
    expect(HOOK_FORMULAS.filter((f) => f.condition).map((f) => f.name)).toEqual(["Why Is X?"]);
  });
});

describe("rankFormulas", () => {
  it("leads with Surprising Fact and Would You? by default", () => {
    expect(leadFormulas()).toEqual(["Surprising Fact", "Would You?"]);
    expect(rankFormulas().at(-1)?.name).toBe("Why Is X?");
  });

  it("ignores a playbook with fewer than 10 tested hooks", () => {
    const playbook = { entries: [{ formula: "The Statistic", tested: MIN_TESTED_HOOKS - 1, avgViews: 9999 }] };
    expect(leadFormulas(playbook)).toEqual(["Surprising Fact", "Would You?"]);
  });

  it("ranks by the user's average views once there are 10 tested hooks", () => {
    const playbook = {
      entries: [
        { formula: "The Statistic", tested: 4, avgViews: 5000 },
        { formula: "Brand Question", tested: 3, avgViews: 9000 },
        { formula: "Surprising Fact", tested: 3, avgViews: 100 },
      ],
    };
    const ranked = rankFormulas(playbook).map((f) => f.name);
    expect(ranked.slice(0, 3)).toEqual(["Brand Question", "The Statistic", "Surprising Fact"]);
    expect(leadFormulas(playbook)).toEqual(["Brand Question", "The Statistic"]);
    // Untested formulas follow in default order, and the conditional one stays last.
    expect(ranked[3]).toBe("Would You?");
    expect(ranked.at(-1)).toBe("Why Is X?");
  });

  it("never makes a conditional formula a lead, even if it performed best", () => {
    const playbook = { entries: [{ formula: "Why Is X?", tested: 10, avgViews: 1_000_000 }] };
    expect(leadFormulas(playbook)).not.toContain("Why Is X?");
  });
});
