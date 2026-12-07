import { describe, expect, it } from "vitest";
import type { Hook } from "@lore/shared";
import { generateHooks } from "../hooks/generate-hooks";
import { writeHook } from "../hooks/write-hook";
import { fakeClient } from "./fake-client";

const script = [{ line: "FamilyMart sold boneless chicken." }, { line: "Customers kept asking for more." }];

const draft = (letter: string, formula: string, spoken: string) => ({
  letter,
  formula,
  spoken,
  on_screen: "Short title",
  rubric: { stops_scroll: true, specific: true, surprise: true, keeps_promise: true, loops: true },
});

describe("generateHooks with a count", () => {
  it("writes three hooks, A to C, with the leads on A and B", async () => {
    const set = {
      hooks: [
        draft("C", "Brand Question", "How did FamilyMart win the chicken war?"),
        draft("A", "Surprising Fact", "FamilyMart's best chicken exists because of complaints."),
        draft("B", "Would You?", "Would you fly there just for chicken?"),
      ],
    };
    const { client, calls } = fakeClient([{ input: set }]);
    const hooks = await generateHooks(script, { client, count: 3 });
    expect(hooks.map((h) => h.letter)).toEqual(["A", "B", "C"]);
    expect(JSON.stringify(calls[0]!.messages)).toMatch(/three hooks/);
  });

  it("refuses a set with the wrong number of hooks and retries", async () => {
    const two = { hooks: [draft("A", "Surprising Fact", "One."), draft("B", "Would You?", "Two?")] };
    const three = {
      hooks: [draft("A", "Surprising Fact", "One thing."), draft("B", "Would You?", "Two things?"), draft("C", "The Statistic", "Three things.")],
    };
    const { client, calls } = fakeClient([{ input: two }, { input: three }]);
    await generateHooks(script, { client, count: 3 });
    expect(calls).toHaveLength(2);
  });

  it("refuses a count outside one to five", async () => {
    await expect(generateHooks(script, { count: 6 })).rejects.toThrow(RangeError);
  });
});

describe("writeHook", () => {
  const others: Hook[] = [
    { letter: "A", formula: "Surprising Fact", spoken: "A fact.", on_screen: "Fact", score: 4 },
    { letter: "B", formula: "Would You?", spoken: "Would you?", on_screen: "You", score: 4 },
  ];

  it("writes the hook for the given letter on an unused formula", async () => {
    const { client, calls } = fakeClient([{ input: draft("C", "The Statistic", "Two million pieces sold in a year.") }]);
    const hook = await writeHook(script, others, "C", { client });
    expect(hook).toMatchObject({ letter: "C", formula: "The Statistic", score: 5 });
    // The prompt offers only formulas the others are not using.
    const prompt = JSON.stringify(calls[0]!.messages);
    expect(prompt).toMatch(/The Statistic/);
    expect(prompt).not.toMatch(/best fit first: Surprising Fact/);
  });

  it("retries when the model reuses another hook's formula", async () => {
    const { client, calls } = fakeClient([
      { input: draft("C", "Would You?", "Would you try it?") },
      { input: draft("C", "The Statistic", "Two million pieces sold in a year.") },
    ]);
    const hook = await writeHook(script, others, "C", { client });
    expect(hook.formula).toBe("The Statistic");
    expect(calls).toHaveLength(2);
    expect(JSON.stringify(calls[1]!.messages.at(-1))).toMatch(/used by another hook/);
  });
});
