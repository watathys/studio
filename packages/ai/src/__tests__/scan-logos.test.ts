import { describe, expect, it } from "vitest";
import { logoCheckFindings, logoContent, scanLogos, LOGO_BATCH, type LogoImage } from "../brands/scan-logos";
import { GenerationError } from "../generate-json";
import { fakeClient } from "./fake-client";

const img = (label: string): LogoImage => ({ label, mediaType: "image/png", data: new Uint8Array([1, 2, 3]) });
const frames = (n: number) => Array.from({ length: n }, (_, i) => img(`story s${i + 1}`));

describe("scanLogos", () => {
  it("sends each frame with its label and returns what the model found", async () => {
    const { client, calls } = fakeClient([{ input: { findings: [{ where: "story s2", brand: "Nike", kind: "logo_mark", confidence: 0.9 }] } }]);
    const r = await scanLogos({ client, images: frames(3) });
    expect(r.scanned).toBe(3);
    expect(r.findings).toEqual([{ where: "story s2", brand: "Nike", kind: "logo_mark", confidence: 0.9 }]);
    const content = calls[0]!.messages[0]!.content as { type: string; text?: string }[];
    expect(content.filter((c) => c.type === "image")).toHaveLength(3);
    expect(content.filter((c) => c.text?.startsWith("Frame label: "))).toHaveLength(3);
    expect(calls[0]!.system).toBeDefined();
  });

  it("makes no call when there is nothing to look at", async () => {
    const { client, calls } = fakeClient([]);
    expect(await scanLogos({ client, images: [] })).toEqual({ findings: [], scanned: 0 });
    expect(calls).toHaveLength(0);
  });

  it("batches large sets", async () => {
    const { client, calls } = fakeClient([{ input: { findings: [] } }, { input: { findings: [] } }, { input: { findings: [] } }]);
    await scanLogos({ client, images: frames(LOGO_BATCH * 2 + 1) });
    expect(calls).toHaveLength(3);
    expect((calls[2]!.messages[0]!.content as unknown[]).filter((c) => (c as { type: string }).type === "image")).toHaveLength(1);
  });

  it("retries with the problem when the model names a frame it was not given", async () => {
    const { client, calls } = fakeClient([
      { input: { findings: [{ where: "story s99", brand: "Nike", kind: "logo_mark", confidence: 0.9 }] } },
      { input: { findings: [{ where: "story s1", brand: "Nike", kind: "logo_mark", confidence: 0.9 }] } },
    ]);
    const r = await scanLogos({ client, images: frames(2) });
    expect(r.findings[0]!.where).toBe("story s1");
    expect(calls).toHaveLength(2);
    expect(JSON.stringify(calls[1]!.messages.at(-1))).toContain("not one of the frame labels");
  });

  it("retries on output that fails the schema, then gives up after 2 retries", async () => {
    const bad = { input: { findings: [{ where: "story s1", brand: "X", kind: "logo", confidence: 3 }] } };
    const { client, calls } = fakeClient([bad, bad, bad]);
    await expect(scanLogos({ client, images: frames(1) })).rejects.toBeInstanceOf(GenerationError);
    expect(calls).toHaveLength(3);
  });

  it("builds request content without touching the images", () => {
    expect(logoContent(frames(2))).toHaveLength(5);
  });
});

describe("logoCheckFindings", () => {
  const f = (over: Partial<Parameters<typeof logoCheckFindings>[0][number]>) => ({ where: "story s1", brand: "Nike", kind: "logo_mark" as const, confidence: 0.9, ...over });

  it("errors on a confident logo, warns on an unsure one, never errors on trade dress or plain lettering", () => {
    expect(logoCheckFindings([f({})])[0]!.level).toBe("error");
    expect(logoCheckFindings([f({ confidence: 0.4 })])[0]!.level).toBe("warn");
    expect(logoCheckFindings([f({ kind: "brand_trade_dress", confidence: 0.99 })])[0]!.level).toBe("warn");
    expect(logoCheckFindings([f({ kind: "plain_lettering", confidence: 0.99 })])[0]!.level).toBe("info");
  });
  it("groups one brand across frames and lists errors first", () => {
    const out = logoCheckFindings([f({ where: "a" }), f({ where: "b" }), f({ where: "c" }), f({ brand: "Uniqlo", kind: "plain_lettering", where: "d" })]);
    expect(out).toHaveLength(2);
    expect(out[0]!.level).toBe("error");
    expect(out[0]!.message).toContain("2 more frames");
    expect(out[1]!.level).toBe("info");
  });
  it("honours a different threshold", () => {
    expect(logoCheckFindings([f({ confidence: 0.7 })], 0.8)[0]!.level).toBe("warn");
  });
  it("returns nothing for no findings", () => expect(logoCheckFindings([])).toEqual([]));
});
