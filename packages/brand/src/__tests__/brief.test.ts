import { describe, expect, it } from "vitest";
import { brandAi, makeBrief, SourceError } from "../index";
import { FAKE_QUOTES, fakeBrandModel } from "../testing/fake-model";
import { KAZZI_BRIEF, KAZZI_SOURCES, makeBrand } from "../testing/fixtures";
import { MemoryBrandStore } from "../testing/memory-store";

function setup(over: Parameters<typeof makeBrand>[0] extends infer T ? Partial<T> : never = {}) {
  const store = new MemoryBrandStore();
  const brand = makeBrand({ name: "Kazzi Soda", ...over });
  store.addBrand(brand);
  const model = fakeBrandModel({ brief: KAZZI_BRIEF, breakFirst: ["submit_brief"] });
  return { store, brand, ai: brandAi(model.client), model };
}

describe("makeBrief", () => {
  it("writes a draft brief from the sources, retrying once with the problem fed back", async () => {
    const { store, brand, ai, model } = setup();
    const out = await makeBrief({ store, ai, readSources: async () => KAZZI_SOURCES }, { brandId: brand.id });
    expect(out).toMatchObject({ version: 1, sources: KAZZI_SOURCES.length });
    expect(store.briefs).toHaveLength(1);
    expect(store.briefs[0]).toMatchObject({ approved: false });
    expect(model.calls.filter((c) => c.tool === "submit_brief")).toHaveLength(2);
    // Nothing runs from a draft.
    expect(await store.loadApprovedBrief(brand.id)).toBeNull();
  });

  it("makes a new version each time and leaves the approved one alone", async () => {
    const { store, brand, ai } = setup();
    const approved = store.addBrief(brand.id, KAZZI_BRIEF, true);
    const out = await makeBrief({ store, ai, readSources: async () => KAZZI_SOURCES }, { brandId: brand.id });
    expect(out.version).toBe(2);
    expect((await store.loadApprovedBrief(brand.id))?.id).toBe(approved);
  });

  it("says plainly when a repository cannot be read", async () => {
    const gone = setup({ source_kind: "github", github_repo: "kazzi/soda", github_installation_id: "11111111-1111-4111-8111-111111111111" });
    await expect(makeBrief({ store: gone.store, ai: gone.ai }, { brandId: gone.brand.id })).rejects.toThrow(/connection is gone/);

    const noApp = setup({ source_kind: "github", github_repo: "kazzi/soda", github_installation_id: "11111111-1111-4111-8111-111111111111" });
    noApp.store.installations.set("11111111-1111-4111-8111-111111111111", 42);
    await expect(makeBrief({ store: noApp.store, ai: noApp.ai }, { brandId: noApp.brand.id })).rejects.toThrow(/not set up/);
  });

  it("searches for what people say first, and writes the brief with it", async () => {
    const { store, brand, ai, model } = setup();
    const out = await makeBrief({ store, ai, readSources: async () => KAZZI_SOURCES }, { brandId: brand.id });
    expect(model.calls[0]!.tool).toBe("submit_research");
    expect(out).toMatchObject({ heard: FAKE_QUOTES.length });
    expect(out.researchError).toBeUndefined();
    expect(store.briefs[0]!.body.heard).toEqual(FAKE_QUOTES);
    const briefPrompt = model.calls.find((c) => c.tool === "submit_brief")!.prompt;
    expect(briefPrompt).toContain(FAKE_QUOTES[0]!.quote);
  });

  it("still writes the brief when the search fails, and says why", async () => {
    const { store, brand, ai } = setup();
    const failing = { ...ai, research: async () => Promise.reject(new Error("web search is not enabled")) };
    const out = await makeBrief({ store, ai: failing, readSources: async () => KAZZI_SOURCES }, { brandId: brand.id });
    expect(out).toMatchObject({ version: 1, heard: 0, researchError: "web search is not enabled" });
    expect(store.briefs[0]!.body.heard).toEqual([]);
  });

  it("refuses to write a brief from nothing", async () => {
    const { store, brand, ai, model } = setup();
    await expect(makeBrief({ store, ai, readSources: async () => [] }, { brandId: brand.id })).rejects.toBeInstanceOf(SourceError);
    expect(model.calls).toHaveLength(0);
  });
});
