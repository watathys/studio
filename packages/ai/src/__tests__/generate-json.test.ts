import { describe, expect, it } from "vitest";
import { z } from "zod";
import { GenerationError, generateJson, normalizeUrl } from "../generate-json";
import { fakeClient, searchResult, submitBlock } from "./fake-client";

const base = {
  system: [],
  prompt: "go",
  schema: z.object({ n: z.number() }),
  toolName: "submit",
  toolDescription: "d",
};

describe("generateJson", () => {
  it("returns valid output on the first try", async () => {
    const { client, calls } = fakeClient([{ input: { n: 1 } }]);
    const out = await generateJson({ ...base, client });
    expect(out.value).toEqual({ n: 1 });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.tool_choice).toMatchObject({ type: "tool", name: "submit" });
  });

  it("asks for the tool in auto mode when the model refuses a forced one, without spending a retry", async () => {
    const { client: inner, calls } = fakeClient([{ input: { n: 3 } }]);
    let refused = 0;
    const client: typeof inner = {
      messages: {
        create: async (params) => {
          if (params.tool_choice?.type === "tool") {
            refused++;
            throw Object.assign(new Error('400 tool_choice: type "tool" and "any" are not supported for this model.'), { status: 400 });
          }
          return inner.messages.create(params);
        },
      },
    };
    const out = await generateJson({ ...base, client, maxRetries: 0 });
    expect(out.value).toEqual({ n: 3 });
    expect(refused).toBe(1);
    expect(calls[0]!.tool_choice).toMatchObject({ type: "auto" });
  });

  it("does not hide other API errors", async () => {
    const client: ReturnType<typeof fakeClient>["client"] = {
      messages: { create: async () => { throw Object.assign(new Error("400 max_tokens too large"), { status: 400 }); } },
    };
    await expect(generateJson({ ...base, client })).rejects.toThrow(/max_tokens/);
  });

  it("feeds the zod error back and retries", async () => {
    const { client, calls } = fakeClient([{ input: { n: "nope" } }, { input: { n: 2 } }]);
    const out = await generateJson({ ...base, client });
    expect(out.value).toEqual({ n: 2 });
    const retryTurn = calls[1]!.messages.at(-1)!;
    expect(JSON.stringify(retryTurn)).toMatch(/is_error/);
    expect(JSON.stringify(retryTurn)).toMatch(/n:/);
  });

  it("feeds semantic check problems back too", async () => {
    const { client, calls } = fakeClient([{ input: { n: 1 } }, { input: { n: 5 } }]);
    const out = await generateJson({ ...base, client, check: (v) => (v.n < 5 ? ["n must be at least 5"] : []) });
    expect(out.value.n).toBe(5);
    expect(JSON.stringify(calls[1]!.messages.at(-1))).toMatch(/n must be at least 5/);
  });

  it("gives up after 2 retries (3 calls) with a GenerationError", async () => {
    const { client, calls } = fakeClient([{ input: {} }, { input: {} }, { input: {} }, { input: { n: 1 } }]);
    await expect(generateJson({ ...base, client })).rejects.toBeInstanceOf(GenerationError);
    expect(calls).toHaveLength(3);
  });

  it("collects source URLs and continues a paused search turn without spending a retry", async () => {
    const { client, calls } = fakeClient([
      { stop_reason: "pause_turn", content: [searchResult("https://a.com/x/#frag")] },
      { content: [searchResult("https://b.com/y"), submitBlock("submit", { n: 3 })] },
    ]);
    const out = await generateJson({ ...base, client, webSearch: { maxUses: 3 }, maxRetries: 0 });
    expect(out.value.n).toBe(3);
    expect(out.sourceUrls.sort()).toEqual(["https://a.com/x", "https://b.com/y"]);
    expect(calls[0]!.tools?.some((t) => "type" in t && t.type === "web_search_20250305")).toBe(true);
    expect(calls[0]!.tool_choice).toMatchObject({ type: "auto" });
    expect(calls).toHaveLength(2);
  });
});

describe("normalizeUrl", () => {
  it("drops fragments and trailing slashes and lowercases the host", () => {
    expect(normalizeUrl("https://Example.com/a/#top")).toBe("https://example.com/a");
  });
});
