import type Anthropic from "@anthropic-ai/sdk";
import { ShotSchema } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { OPUS_MODEL } from "../clients/anthropic";
import { generateJson, simplifyTuples } from "../generate-json";
import { fakeClient } from "./fake-client";

describe("simplifyTuples", () => {
  it("rewrites a tuple as a fixed-length array", () => {
    const schema = simplifyTuples(z.toJSONSchema(z.object({ at: z.tuple([z.number(), z.number()]) }), { target: "draft-7" }));
    expect((schema as unknown as { properties: { at: unknown } }).properties.at).toEqual({ type: "array", items: { type: "number" }, minItems: 2, maxItems: 2 });
  });

  it("leaves no array-form `items` anywhere in the ShotList tool schema", () => {
    const schema = simplifyTuples(z.toJSONSchema(z.object({ shots: z.array(ShotSchema) }), { target: "draft-7" }));
    expect(JSON.stringify(schema)).not.toMatch(/"items":\[/);
    expect(JSON.stringify(schema)).not.toMatch(/additionalItems/);
  });

  it("keeps a normal array's items alone", () => {
    const schema = simplifyTuples(z.toJSONSchema(z.object({ xs: z.array(z.string()) }), { target: "draft-7" }));
    expect((schema as unknown as { properties: { xs: unknown } }).properties.xs).toMatchObject({ type: "array", items: { type: "string" } });
  });
});

describe("generateJson options", () => {
  const schema = z.object({ ok: z.boolean() });

  it("uses the model it is given and sends content blocks (text and images) as the prompt", async () => {
    const { client, calls } = fakeClient([{ input: { ok: true } }]);
    const prompt: Anthropic.ContentBlockParam[] = [
      { type: "text", text: "look" },
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "AAAA" } },
    ];
    await generateJson({ client, system: [], prompt, model: OPUS_MODEL, schema, toolName: "submit", toolDescription: "x" });
    expect(calls[0]!.model).toBe(OPUS_MODEL);
    expect(calls[0]!.messages[0]!.content).toEqual(prompt);
  });

  it("defaults to Sonnet", async () => {
    const { client, calls } = fakeClient([{ input: { ok: true } }]);
    await generateJson({ client, system: [], prompt: "hi", schema, toolName: "submit", toolDescription: "x" });
    expect(calls[0]!.model).toBe("claude-sonnet-5-5");
  });
});
