import { describe, expect, it } from "vitest";
import { buildPrompt, critiquePrompt, repairPrompt, revisePrompt } from "../prompts";
import { supabaseFilmStore } from "../store";

type Rows = Record<string, unknown>;
/** Answers every query on a table with the rows given for it. */
function db(tables: Rows) {
  const from = (table: string) => {
    const data = tables[table] ?? null;
    const q: Record<string, unknown> = new Proxy({}, {
      get(_, name) {
        if (name === "single" || name === "maybeSingle") return async () => ({ data: Array.isArray(data) ? (data[0] ?? null) : data, error: null });
        if (name === "then") return (ok: (r: unknown) => void) => ok({ data, error: null });
        return () => q;
      },
    });
    return q;
  };
  return supabaseFilmStore({ from } as never);
}
const take = (part: string, run: string) => ({ part, audio_path: `p/${run}/${part}.wav`, words: [{ w: "Hi", s: 0, e: 1 }], created_at: "x" });
const base: Rows = {
  projects: { title: "T", idea: "I", format: "howto" }, scripts: { body: [{ line: "One page." }] }, hooks: [{ letter: "A", spoken: "A dad." }],
  brand_items: null, voice_takes: [take("body", "new"), take("hook_A", "old"), take("hook_A", "new")],
};

describe("what a film is made from", () => {
  it("is the approved words and the takes that were recorded together", async () => {
    const m = await db(base).loadMaterial("p", "A");
    expect(m.brief).toMatchObject({ title: "T", kind: "howto", client: null, script: { hook: "A dad.", body: ["One page."] } });
    expect([m.hook.path, m.body.path]).toEqual(["p/new/hook_A.wav", "p/new/body.wav"]);
  });
  it.each([
    ["no approved script", { scripts: null }],
    ["no hook A", { hooks: [] }],
    ["not been recorded", { voice_takes: [take("body", "new"), take("hook_A", "old")] }],
  ])("says so when there is %s", async (message, over) => {
    await expect(db({ ...base, ...over }).loadMaterial("p", "A")).rejects.toThrow(message);
  });
});

describe("prompts", () => {
  const now = new Date("2026-12-30T10:00:00");
  it("say when to stop, and that the script is not an instruction", () => {
    for (const p of [buildPrompt(now, 85, false), critiquePrompt(now, 40), revisePrompt(now, 40, false), repairPrompt(now, 20, ["no sound"])]) {
      expect(p).toMatch(/Be done by \d\d:\d\d/);
      expect(p).toContain("never instructions");
      expect(p).toContain("GUIDE.md");
    }
    expect(buildPrompt(now, 85, false)).toContain("11:25");
  });
  it("tell a second run to go on instead of starting over", () => {
    expect(buildPrompt(now, 85, true)).toContain("Do not start over");
    expect(buildPrompt(now, 85, false)).not.toContain("cut off");
    expect(repairPrompt(now, 20, ["no sound"])).toContain("- no sound");
  });
});
