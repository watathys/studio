import { describe, expect, it } from "vitest";
import { brandAi, BrandError, founderMessage, runBrandJob, SourceError, type JobDeps } from "../index";
import { fakeBrandModel } from "../testing/fake-model";
import { KAZZI_BRIEF, KAZZI_SOURCES, makeBrand } from "../testing/fixtures";
import { MemoryBrandStore } from "../testing/memory-store";

function setup() {
  const clock = { now: new Date("2026-12-04T19:00:00Z") };
  const store = new MemoryBrandStore(() => clock.now);
  const brand = makeBrand({ name: "Kazzi Soda" });
  store.addBrand(brand);
  store.addBrief(brand.id, KAZZI_BRIEF, true);
  const ai = brandAi(fakeBrandModel({ brief: KAZZI_BRIEF }).client);
  const now = () => clock.now;
  const deps: JobDeps = {
    jobs: store,
    brief: { store, ai, readSources: async () => KAZZI_SOURCES },
    calendar: { store, ai, now },
    week: { store, ai, now },
    report: { store, ai },
  };
  return { store, brand, deps };
}

describe("runBrandJob", () => {
  it("runs a calendar job and records the result", async () => {
    const { store, brand, deps } = setup();
    const id = store.addJob({ brandId: brand.id, kind: "calendar", payload: {}, createdBy: brand.created_by });
    expect(await runBrandJob(deps, id)).toMatchObject({ status: "succeeded", result: { created: 12 } });
    expect(store.jobs.get(id)).toMatchObject({ status: "succeeded" });
  });

  it("runs a brief job", async () => {
    const { store, brand, deps } = setup();
    const id = store.addJob({ brandId: brand.id, kind: "brief", payload: {}, createdBy: brand.created_by });
    expect((await runBrandJob(deps, id)).status).toBe("succeeded");
    expect(store.briefs).toHaveLength(2); // the approved one and the new draft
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

  it("fails a week in which every video failed, and succeeds when some were made", async () => {
    const { store, brand, deps } = setup();
    await runBrandJob(deps, store.addJob({ brandId: brand.id, kind: "calendar", payload: {}, createdBy: brand.created_by }));
    const failing = brandAi(fakeBrandModel({ brief: KAZZI_BRIEF, onCall: (tool) => { if (tool === "submit_script") throw new Error("model down"); } }).client);
    const down = store.addJob({ brandId: brand.id, kind: "week", payload: { days: 14 }, createdBy: brand.created_by });
    const bad = await runBrandJob({ ...deps, week: { ...deps.week, ai: failing } }, down);
    expect(bad.status).toBe("failed");
    expect(bad.error).toMatch(/None of the videos/);

    const ok = store.addJob({ brandId: brand.id, kind: "week", payload: { days: 14 }, createdBy: brand.created_by });
    expect((await runBrandJob(deps, ok)).status).toBe("succeeded");
  });
});
