import { describe, expect, it } from "vitest";
import { IDEAS_PER_BATCH } from "@lore/shared";
import { approveIdea, brandAi, BrandError, founderMessage, runBrandJob, SourceError, type JobDeps } from "../index";
import { fakeBrandModel } from "../testing/fake-model";
import { fakeTeam } from "../testing/fake-team";
import { KAZZI_BRIEF, KAZZI_SOURCES, makeBrand } from "../testing/fixtures";
import { MemoryBrandStore } from "../testing/memory-store";

function setup() {
  const clock = { now: new Date("2026-12-04T19:00:00Z") };
  const store = new MemoryBrandStore(() => clock.now);
  const brand = makeBrand({ name: "Kazzi Soda" });
  store.addBrand(brand);
  store.addBrief(brand.id, KAZZI_BRIEF, true);
  const model = fakeBrandModel({ brief: KAZZI_BRIEF });
  const ai = brandAi(model.client);
  const now = () => clock.now;
  const team = fakeTeam();
  const deps: JobDeps = {
    jobs: store,
    brief: { store, ai, readSources: async () => KAZZI_SOURCES },
    ideas: { store, finds: store, ai, ...team, now },
    scripts: { store, ai, ...team, now },
    report: { store, ai },
  };
  return { store, brand, deps, model, team };
}

describe("runBrandJob", () => {
  it("runs an ideas job and records the result", async () => {
    const { store, brand, deps } = setup();
    const id = store.addJob({ brandId: brand.id, kind: "calendar", payload: {}, createdBy: brand.created_by });
    expect(await runBrandJob(deps, id)).toMatchObject({ status: "succeeded", result: { created: IDEAS_PER_BATCH } });
    expect(store.jobs.get(id)).toMatchObject({ status: "succeeded" });
  });

  it("writes ideas for the purpose the founder picked, with what is new as the founder's note", async () => {
    const { store, brand, deps } = setup();
    const news = "Decks now come with a blank card you can write on.";
    const run = (payload: unknown) => runBrandJob(deps, store.addJob({ brandId: brand.id, kind: "calendar", payload, createdBy: brand.created_by }));
    expect((await run({ purpose: "launch", news })).status).toBe("succeeded");
    const launched = [...store.items.values()];
    expect(new Set(launched.map((i) => i.kind))).toEqual(new Set(["explainer", "build_in_public"]));
    expect(launched.every((i) => i.purpose === "launch" && i.founder_note === news)).toBe(true);

    await run({ purpose: "views", news });
    const views = [...store.items.values()].filter((i) => i.purpose === "views");
    expect(views).toHaveLength(IDEAS_PER_BATCH);
    expect(views.every((i) => i.founder_note === "")).toBe(true); // nobody asked for news here
    expect((await run({ purpose: "launch", news: "" })).status).toBe("failed");
  });

  it("runs a brief job", async () => {
    const { store, brand, deps } = setup();
    const id = store.addJob({ brandId: brand.id, kind: "brief", payload: {}, createdBy: brand.created_by });
    expect((await runBrandJob(deps, id)).status).toBe("succeeded");
    expect(store.briefs).toHaveLength(2); // the approved one and the new draft
  });

  it("gives the search and the brief what the founder said about the company", async () => {
    const { store, brand, deps, model } = setup();
    const own_words = "Recipe cards for parents hosting parties.";
    await runBrandJob(deps, store.addJob({ brandId: brand.id, kind: "brief", payload: { own_words }, createdBy: brand.created_by }));
    for (const tool of ["submit_research", "submit_brief"]) {
      expect(model.calls.find((c) => c.tool === tool)!.prompt).toContain(own_words);
    }
  });

  it("gives the writer the plan behind an idea, which the founder does not see", async () => {
    const { store, brand, deps, model } = setup();
    await runBrandJob(deps, store.addJob({ brandId: brand.id, kind: "calendar", payload: { purpose: "views", news: "" }, createdBy: brand.created_by }));
    const [item] = [...store.items.values()];
    const { plan } = item!.hook_draft as { plan: string };
    expect(item!.idea).not.toContain(plan);
    await approveIdea(store, item!.id);
    await runBrandJob(deps, store.addJob({ brandId: brand.id, kind: "week", payload: {}, createdBy: brand.created_by }));
    expect(model.calls.find((c) => c.tool === "submit_versions")!.prompt).toContain(plan);
  });

  it("takes a job once, however many runs are started for it", async () => {
    const { store, brand, deps } = setup();
    const id = store.addJob({ brandId: brand.id, kind: "calendar", payload: {}, createdBy: brand.created_by });
    const [a, b] = await Promise.all([runBrandJob(deps, id), runBrandJob(deps, id)]);
    expect([a.status, b.status].sort()).toEqual(["skipped", "succeeded"]);
  });

  it("tells the founder our own messages and hides everything else", async () => {
    const { store, brand, deps } = setup();
    const noBrief = store.addJob({ brandId: brand.id, kind: "report", payload: { month: "2026-11-01" }, createdBy: brand.created_by });
    store.briefs.length = 0;
    const out = await runBrandJob(deps, noBrief);
    expect(out).toMatchObject({ status: "failed", error: "Approve the Brand Brief first." });

    const broken = store.addJob({ brandId: "00000000-0000-4000-8000-000000000000", kind: "calendar", payload: {}, createdBy: null });
    const hidden = await runBrandJob(deps, broken);
    expect(hidden.status).toBe("failed");
    expect(hidden.error).not.toMatch(/no such brand/);
    expect(hidden.detail).toMatch(/no such brand/); // for the logs
    expect(store.jobs.get(broken)?.status).toBe("failed"); // never left running

    expect(founderMessage(new BrandError("a"))).toBe("a");
    expect(founderMessage(new SourceError("b"))).toBe("b");
  });

  it("refuses a bad payload instead of guessing", async () => {
    const { store, brand, deps } = setup();
    const id = store.addJob({ brandId: brand.id, kind: "report", payload: { month: "last month" }, createdBy: brand.created_by });
    expect((await runBrandJob(deps, id)).status).toBe("failed");
  });

  it("fails when every script failed, and succeeds when some were written", async () => {
    const { store, brand, deps } = setup();
    await runBrandJob(deps, store.addJob({ brandId: brand.id, kind: "calendar", payload: {}, createdBy: brand.created_by }));
    const approve = async (kind: string) => approveIdea(store, [...store.items.values()].find((i) => i.kind === kind)!.id);
    const ai = { ...deps.scripts.ai, versions: async () => Promise.reject(new Error("model down")) };

    await approve("howto");
    const bad = await runBrandJob({ ...deps, scripts: { ...deps.scripts, ai } }, store.addJob({ brandId: brand.id, kind: "week", payload: {}, createdBy: brand.created_by }));
    expect(bad.status).toBe("failed");
    expect(bad.error).toMatch(/scripts could not be written/);

    await approve("explainer");
    const ok = store.addJob({ brandId: brand.id, kind: "week", payload: {}, createdBy: brand.created_by });
    expect((await runBrandJob(deps, ok)).status).toBe("succeeded");
  });
});
