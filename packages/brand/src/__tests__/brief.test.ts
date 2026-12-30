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

  it("still knows what the founder corrected when the source is read again", async () => {
    const { store, brand, ai, model } = setup();
    store.addBrief(brand.id, { ...KAZZI_BRIEF, corrections: ["The deck has no video tutorials any more."] }, true);
    await makeBrief({ store, ai, readSources: async () => KAZZI_SOURCES }, { brandId: brand.id });
    expect(model.calls.find((c) => c.tool === "submit_brief")!.prompt).toContain("no video tutorials any more");
    expect(store.briefs.at(-1)!.body.corrections).toEqual(["The deck has no video tutorials any more."]);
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

describe("walking through the live site", () => {
  const note = (path: string, seenAs: "app" | "public", text = `Notes on ${path}`) => ({ url: `https://www.homesodabar.com${path}`, title: path, seenAs, text });
  const walked = (...notes: ReturnType<typeof note>[]) => async () => ({ notes, failed: [], problem: null });
  const read = async () => KAZZI_SOURCES;
  const tourNote = (store: MemoryBrandStore) => store.readingNotes.get(store.briefs[0]!.id)?.tour;

  it("writes the brief from it too, and keeps signed-in pages out of the web search", async () => {
    const { store, brand, ai, model } = setup();
    const out = await makeBrief({ store, ai, readSources: read, tour: walked(note("/library", "app", "SIGNED-IN NOTES"), note("/how", "public")) }, { brandId: brand.id });
    expect(out.sources).toBe(KAZZI_SOURCES.length + 2);
    expect(model.calls.find((c) => c.tool === "submit_brief")!.prompt).toContain("SIGNED-IN NOTES");
    expect(model.calls.find((c) => c.tool === "submit_research")!.prompt).not.toContain("SIGNED-IN NOTES");
    expect(tourNote(store)).toEqual({ public_pages: 1, signed_in_pages: 1, problem: null });
  });

  it("tells the product apart from a home page on the same address", async () => {
    const { store, brand, ai, model } = setup();
    await makeBrief({ store, ai, readSources: read, tour: walked(note("/", "app", "INSIDE")) }, { brandId: brand.id });
    expect(model.calls.find((c) => c.tool === "submit_brief")!.prompt).toMatch(/url="https:\/\/www\.homesodabar\.com\/\?signed-in" kind="app"/);
  });

  it("does not say a public page twice", async () => {
    const { store, brand, ai } = setup();
    const out = await makeBrief({ store, ai, readSources: read, tour: walked(note("/", "public")) }, { brandId: brand.id });
    expect(out.sources).toBe(KAZZI_SOURCES.length);
  });

  it("still writes the brief when the walk fails, and tells the founder", async () => {
    const { store, brand, ai } = setup();
    const logged: string[] = [];
    await makeBrief({ store, ai, readSources: read, tour: () => Promise.reject(new Error("Atonom answered 500")), log: (m) => logged.push(m) }, { brandId: brand.id });
    expect(tourNote(store)?.problem).toMatch(/could not walk through your live site/);
    expect(tourNote(store)?.problem).not.toContain("500");
    expect(logged).toHaveLength(1);
  });

  it("writes from the walk alone when a plain reader sees nothing, and gives the reader's reason when both fail", async () => {
    const { store, brand, ai } = setup();
    const empty = () => Promise.reject(new SourceError("We can only read a few words on that site"));
    const page = note("/", "public");
    // The fake brief cites the sources it is normally given.
    const all = KAZZI_SOURCES.map((s) => ({ url: s.url, title: s.title, seenAs: "public" as const, text: s.text }));
    await makeBrief({ store, ai, readSources: empty, tour: walked(page, ...all) }, { brandId: brand.id });
    expect(store.briefs).toHaveLength(1);
    await expect(makeBrief({ store, ai, readSources: empty, tour: walked() }, { brandId: brand.id })).rejects.toThrow(/only read a few words/);
  });
});
