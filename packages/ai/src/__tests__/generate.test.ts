import { describe, expect, it } from "vitest";
import { generateHooks } from "../hooks/generate-hooks";
import { regenerateHook } from "../hooks/regenerate-hook";
import { scoreRubric } from "../hooks/schema";
import { generateScript } from "../script/generate-script";
import { regenerateLine } from "../script/regenerate-line";
import { fakeClient, searchResult, submitBlock } from "./fake-client";

const url = "https://example.com/story";
const tenWords = (i: number) => `Line ${i} has exactly ten plain spoken words in it.`;
const lines = (withSource: boolean) =>
  Array.from({ length: 15 }, (_, i) => ({ line: tenWords(i), ...(withSource ? { source_url: url } : {}) }));

describe("generateScript", () => {
  it("researches story formats and requires sourced lines", async () => {
    const { client, calls } = fakeClient([
      { content: [searchResult(url), submitBlock("submit_script", { lines: lines(true) })] },
    ]);
    const out = await generateScript(
      { idea: "KitFat", format: "story", lengthS: 45, styleSlug: "lantern-pro" },
      { client, styleGuide: "# guide" },
    );
    expect(out.lines).toHaveLength(15);
    expect(out.lines.every((l) => l.source_url === url)).toBe(true);
    expect(calls[0]!.tools?.some((t) => "type" in t && t.type === "web_search_20250305")).toBe(true);
    // Rules and style guide are cached system blocks.
    expect(calls[0]!.system).toHaveLength(2);
    expect(JSON.stringify(calls[0]!.system)).toMatch(/cache_control/);
  });

  it("rejects a source URL the search never returned, then accepts the fix", async () => {
    const { client, calls } = fakeClient([
      { content: [searchResult(url), submitBlock("submit_script", { lines: lines(true).map((l) => ({ ...l, source_url: "https://invented.io" })) })] },
      { content: [submitBlock("submit_script", { lines: lines(true) })] },
    ]);
    const out = await generateScript({ idea: "x", format: "explainer", lengthS: 45, styleSlug: "s" }, { client });
    expect(out.lines[0]!.source_url).toBe(url);
    expect(calls).toHaveLength(2);
  });

  it("skips research for how-to formats", async () => {
    const { client, calls } = fakeClient([{ input: { lines: lines(false) } }]);
    await generateScript({ idea: "be on time", format: "howto", lengthS: 45, styleSlug: "s" }, { client });
    expect(calls[0]!.tools).toHaveLength(1);
    expect(calls[0]!.tool_choice).toMatchObject({ type: "tool" });
  });

  it("needs an idea or a pasted script", async () => {
    const { client } = fakeClient([]);
    await expect(generateScript({ format: "story", lengthS: 45, styleSlug: "s" }, { client })).rejects.toThrow();
  });
});

describe("regenerateLine", () => {
  it("keeps the source_url and needs a changed line of similar length", async () => {
    const script = lines(true);
    const { client, calls } = fakeClient([
      { input: { line: script[3]!.line } },
      { input: { line: "A brand new line with ten other plain spoken words." } },
    ]);
    const out = await regenerateLine(script, 3, { styleSlug: "s", client });
    expect(out).toEqual({ line: "A brand new line with ten other plain spoken words.", source_url: url });
    expect(calls).toHaveLength(2);
  });
});

const draft = (letter: string, formula: string, spoken: string, rubric = [true, true, true, true, true]) => ({
  letter,
  formula,
  spoken,
  on_screen: "Short title",
  rubric: {
    stops_scroll: rubric[0],
    specific: rubric[1],
    surprise: rubric[2],
    keeps_promise: rubric[3],
    loops: rubric[4],
  },
});

const goodSet = {
  hooks: [
    draft("B", "Would You?", "Would you fly there just for chicken?", [true, true, true, true, false]),
    draft("A", "Surprising Fact", "FamilyMart's best chicken exists because of complaints."),
    draft("C", "Brand Question", "How did FamilyMart win the chicken war?"),
    draft("D", "The Statistic", "FamilyMart sold 2.6 billion pieces of chicken."),
    draft("E", "Contrast", "Convenience stores beat KFC at chicken.", [true, true, false, true, true]),
  ],
};

describe("generateHooks", () => {
  it("returns five sorted hooks with computed scores", async () => {
    const { client, calls } = fakeClient([{ input: goodSet }]);
    const hooks = await generateHooks(lines(true), { client });
    expect(hooks.map((h) => h.letter)).toEqual(["A", "B", "C", "D", "E"]);
    expect(hooks.map((h) => h.score)).toEqual([5, 4, 5, 5, 4]);
    expect(hooks[0]).not.toHaveProperty("rubric");
    // Formula bank + rules are a cached system block.
    expect(JSON.stringify(calls[0]!.system)).toMatch(/Surprising Fact[\s\S]*cache_control/);
  });

  it("rejects hooks that are over the word limits and retries", async () => {
    const tooLong = { hooks: goodSet.hooks.map((h) => ({ ...h, spoken: "one two three four five six seven eight nine ten eleven" })) };
    const { client, calls } = fakeClient([{ input: tooLong }, { input: goodSet }]);
    await generateHooks(lines(true), { client });
    expect(calls).toHaveLength(2);
  });

  it("requires the lead formulas on A and B", async () => {
    const wrong = { hooks: goodSet.hooks.map((h) => (h.letter === "A" ? { ...h, formula: "Bold Claim" } : h)) };
    const { client, calls } = fakeClient([{ input: wrong }, { input: goodSet }]);
    await generateHooks(lines(true), { client });
    expect(JSON.stringify(calls[1]!.messages.at(-1))).toMatch(/lead formulas/);
  });

  it("blocks a plain Why Is X? unless the question holds the surprise", async () => {
    const why = {
      hooks: goodSet.hooks.map((h) =>
        h.letter === "E" ? draft("E", "Why Is X?", "Why is this chicken boneless?", [true, true, false, true, true]) : h,
      ),
    };
    const { client, calls } = fakeClient([{ input: why }, { input: goodSet }]);
    await generateHooks(lines(true), { client });
    expect(JSON.stringify(calls[1]!.messages.at(-1))).toMatch(/only allowed when the question itself contains the surprise/);
  });

  it("ranks by the playbook once there are 10 tested hooks", async () => {
    const playbook = {
      entries: [
        { formula: "Brand Question", tested: 6, avgViews: 9000 },
        { formula: "The Statistic", tested: 5, avgViews: 8000 },
      ],
    };
    const swapped = {
      hooks: goodSet.hooks.map((h) =>
        h.letter === "A"
          ? { ...h, formula: "Brand Question" }
          : h.letter === "B"
            ? { ...h, formula: "The Statistic" }
            : h.letter === "C"
              ? { ...h, formula: "Surprising Fact" }
              : h.letter === "D"
                ? { ...h, formula: "Would You?" }
                : h,
      ),
    };
    const { client, calls } = fakeClient([{ input: swapped }]);
    const hooks = await generateHooks(lines(true), { client, playbook });
    expect(hooks[0]!.formula).toBe("Brand Question");
    expect(JSON.stringify(calls[0]!.messages[0])).toMatch(/Hook Playbook/);
  });
});

describe("regenerateHook", () => {
  it("keeps letter and formula, and must change the wording", async () => {
    const current = [
      { letter: "A", formula: "Surprising Fact", spoken: "Old A line.", on_screen: "Old", score: 3 },
      { letter: "B", formula: "Would You?", spoken: "Old B line.", on_screen: "Old", score: 3 },
    ] as const;
    const { client, calls } = fakeClient([
      { input: draft("A", "Surprising Fact", "Old A line.") },
      { input: draft("A", "Surprising Fact", "A fresh opening fact.", [true, true, true, false, false]) },
    ]);
    const out = await regenerateHook(lines(true), [...current], "A", { client });
    expect(out).toEqual({ letter: "A", formula: "Surprising Fact", spoken: "A fresh opening fact.", on_screen: "Short title", score: 3 });
    expect(calls).toHaveLength(2);
  });
});

describe("scoreRubric", () => {
  it("is the count of points, at least 1", () => {
    const none = { stops_scroll: false, specific: false, surprise: false, keeps_promise: false, loops: false };
    expect(scoreRubric(none)).toBe(1);
    expect(scoreRubric({ ...none, specific: true, loops: true })).toBe(2);
  });
});
