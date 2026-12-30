import { AtonomError } from "@lore/ai";
import { IDEAS_PER_BATCH, notesOf } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { addIdeas, brandAi, collectFinds, type IdeasDeps } from "../index";
import { fakeBrandModel, HISTORY_URL } from "../testing/fake-model";
import { fakeTeam } from "../testing/fake-team";
import { KAZZI_BRIEF, makeBrand } from "../testing/fixtures";
import { MemoryBrandStore } from "../testing/memory-store";

const DAY = 86_400_000;
const COMPLAINT = { about: "The soda was flat.", quote: "mine went flat before lunch", url: "https://forum.example/1", date: null };

function setup(team: Parameters<typeof fakeTeam>[0] = {}) {
  const clock = { now: new Date("2026-12-28T10:00:00Z") };
  const now = () => clock.now;
  const store = new MemoryBrandStore(now);
  const brand = makeBrand({ name: "Kazzi Soda" });
  store.addBrand(brand);
  store.addBrief(brand.id, KAZZI_BRIEF, true);
  const model = fakeBrandModel({ brief: KAZZI_BRIEF });
  const logged: string[] = [];
  const fake = fakeTeam({ complaints: async () => [COMPLAINT], ...team });
  const deps: IdeasDeps = { store, finds: store, ai: brandAi(model.client), ...fake, now, log: (m) => void logged.push(m) };
  const items = () => [...store.items.values()];
  return { clock, store, brand, model, deps, logged, items, asked: fake.asked, ideas: () => addIdeas(deps, { brandId: brand.id }), collect: () => collectFinds(deps, brand.id) };
}

describe("coming up with ideas", () => {
  it("shows a true story only with the page that backs it up", async () => {
    const { ideas, items } = setup();
    expect(await ideas()).toEqual({ created: IDEAS_PER_BATCH });
    const stories = items().filter((i) => i.kind === "history_story");
    expect(stories.length).toBeGreaterThan(0);
    for (const s of stories) expect(notesOf(s).sources).toEqual([{ title: "Gas in liquids", url: HISTORY_URL }]);
  });

  it("goes on without true stories when Atonom does not answer", async () => {
    const { ideas, items, logged } = setup({ search: async () => Promise.reject(new AtonomError("down")) });
    expect((await ideas()).created).toBe(IDEAS_PER_BATCH);
    expect(items().some((i) => i.kind === "history_story")).toBe(false);
    expect(logged.join()).toMatch(/true stories/);
  });

  it("never has the founder say something nobody told us", async () => {
    const { ideas, items, model } = setup();
    await ideas();
    expect(items().some((i) => i.kind === "build_in_public")).toBe(false);
    expect(model.calls.find((c) => c.tool === "submit_ideas")!.prompt).not.toMatch(/build_in_public/);
  });
});

describe("the hidden list of finds", () => {
  it("offers each find to the ideas until one grew out of it", async () => {
    const { collect, ideas, model } = setup();
    expect(await collect()).toEqual({ saved: 1, skipped: false });
    await ideas();
    await ideas();
    const prompts = model.calls.filter((c) => c.tool === "submit_ideas").map((c) => c.prompt.includes(COMPLAINT.quote));
    expect(prompts).toEqual([true, false]);
  });

  it("does not look again while the list is fresh, and forgets old finds", async () => {
    const { clock, collect, asked, store, brand } = setup();
    await collect();
    clock.now = new Date(clock.now.getTime() + 29 * DAY);
    expect(await collect()).toEqual({ saved: 0, skipped: true });
    expect(asked).toHaveLength(1);
    clock.now = new Date(clock.now.getTime() + 160 * DAY);
    expect(await store.listFinds(brand.id, clock.now)).toEqual([]);
    expect((await collect()).skipped).toBe(false);
  });

  it("is no reason to have no ideas when it cannot be read", async () => {
    const { ideas, store, logged } = setup();
    store.listFinds = async () => Promise.reject(new Error("no such table"));
    expect((await ideas()).created).toBe(IDEAS_PER_BATCH);
    expect(logged.join()).toMatch(/finds could not be read/);
  });
});
