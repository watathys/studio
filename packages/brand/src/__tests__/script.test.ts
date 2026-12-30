import { AtonomError, type ResearchTeam } from "@lore/ai";
import { describe, expect, it } from "vitest";
import { notesOf, TeamWorkSchema, VideoResultsSchema, type BrandItem, type ContentKind } from "@lore/shared";
import { newestPerPost } from "../supabase/past-results";
import { addIdeas, approveIdea, brandAi, parseResultsCsv, runBrandJob, type BrandAi, type JobDeps, type ResearchDeps } from "../index";
import { fakeBrandModel, HISTORY_URL } from "../testing/fake-model";
import { fakeTeam } from "../testing/fake-team";
import { KAZZI_BRIEF, makeBrand } from "../testing/fixtures";
import { MemoryBrandStore } from "../testing/memory-store";

const RESULTS = { channel: "A comedy channel", videos: [{ title: "How to Text", views: 2000, shares: 40 }] };
const down = async () => {
  throw new AtonomError("Atonom job A4IAQ-X failed: 500 upstream");
};
type Write = BrandAi["versions"];

async function setup(over: { write?: (real: Write) => Write; team?: Partial<ResearchTeam> & Partial<Pick<ResearchDeps, "readPage">> } = {}) {
  const store = new MemoryBrandStore(() => new Date("2026-12-23T10:00:00Z"));
  const brand = makeBrand({ name: "Kazzi Soda" });
  store.addBrand(brand);
  store.addBrief(brand.id, KAZZI_BRIEF, true);
  const model = fakeBrandModel({ brief: KAZZI_BRIEF });
  const real = brandAi(model.client);
  const ai = { ...real, versions: over.write?.(real.versions) ?? real.versions };
  const team = fakeTeam(over.team);
  const now = store.clock;
  const deps: JobDeps = { jobs: store, brief: { store, ai }, ideas: { store, finds: store, ai, ...fakeTeam(), now }, scripts: { store, ai, ...team, now }, report: { store, ai } };
  await addIdeas(deps.ideas, { brandId: brand.id });
  const itemOf = (kind: ContentKind) => [...store.items.values()].find((i) => i.kind === kind)!;
  const run = async (kind: "week" | "script", payload: unknown) => {
    const id = store.addJob({ brandId: brand.id, kind, payload, createdBy: brand.created_by });
    const outcome = await runBrandJob(deps, id);
    return { id, outcome, result: (store.jobs.get(id) as { result?: unknown }).result };
  };
  /** Approves the ideas and has them written. */
  const write = async (...items: { id: string }[]) => {
    for (const i of items) await approveIdea(store, i.id);
    return run("week", {});
  };
  const projectOf = (itemId: string) => store.projects.get(store.items.get(itemId)!.project_id!)!;
  const prompts = () => model.calls.filter((c) => c.tool === "submit_versions").map((c) => c.prompt);
  const change = (item: BrandItem, patch: Partial<BrandItem>) => void store.items.set(item.id, { ...item, ...patch });
  return { store, brand, deps, team, itemOf, run, write, projectOf, prompts, change };
}

describe("writing approved ideas", () => {
  it("writes the versions in one go, saves the recommended one, and keeps them all to pick from", async () => {
    const { itemOf, prompts, store, projectOf, write } = await setup();
    const item = itemOf("history_story");
    const { result } = await write(item);

    expect(prompts()).toHaveLength(1);
    expect(prompts()[0]).toContain(item.idea);
    const { versions } = TeamWorkSchema.parse(result).basis[item.id]!;
    expect(versions.map((v) => [v.name, v.recommended])).toEqual([["The guest", "It is the funniest."], ["The host", ""], ["The bottle", ""]]);
    expect(versions.every((v) => v.hooks.map((h) => h.letter).join("") === "AB")).toBe(true);
    expect(projectOf(item.id).scripts).toHaveLength(1);
    expect(projectOf(item.id).scripts[0]!.lines).toEqual(versions[0]!.lines);
    expect(store.items.get(item.id)).toMatchObject({ status: "in_review", chosen_hook: "A", hook_spoken: "My soda died at the party." });
  });

  it("opens the page the idea came with and more that the team finds, and keeps only their links", async () => {
    const { itemOf, prompts, team, write } = await setup();
    const item = itemOf("history_story");
    const { result } = await write(item);
    expect(team.asked).toEqual([{ job: "sources", what: "The true surprising soda story" }]);
    expect(prompts()[0]).toContain("warm liquid holds a lot less gas");
    expect(TeamWorkSchema.parse(result).basis[item.id]!.sources).toEqual([{ url: HISTORY_URL, title: "Gas in liquids", problem: null }]);
    expect(JSON.stringify(result)).not.toContain("warm liquid holds"); // other people's pages are not kept
  });

  it("looks nothing up for a video that needs nothing real", async () => {
    const { itemOf, team, write } = await setup();
    await write(itemOf("howto"), itemOf("explainer"));
    expect(team.asked).toEqual([]);
  });

  it("looks things up for a tips video from before ideas said what to look up", async () => {
    const { itemOf, team, write, change } = await setup();
    const item = itemOf("howto");
    change(item, { hook_draft: { spoken: "Old hook", plan: "Old plan" } });
    await write(item);
    expect(team.asked[0]).toMatchObject({ job: "sources", what: expect.stringContaining("Old plan") });
  });

  it("writes a story from its own page when Atonom is down, and says so in plain words when it has none", async () => {
    const { itemOf, write, change, run, store } = await setup({ team: { sources: down } });
    const item = itemOf("history_story");
    expect((await write(item)).outcome.status).toBe("succeeded");

    const other = [...store.items.values()].filter((i) => i.kind === "history_story")[1]!;
    change(other, { status: "scripting", hook_draft: { ...notesOf(other), sources: [] } });
    const { outcome } = await run("week", {});
    expect(outcome.error).toMatch(/research team/i);
    expect(outcome.error).not.toMatch(/500|A4IAQ/);
  });

  it("never writes a true story when no page about it opens", async () => {
    const { itemOf, write, prompts } = await setup({ team: { readPage: async () => Promise.reject(new Error("404")) } });
    const { outcome } = await write(itemOf("history_story"));
    expect(outcome.error).toMatch(/No page could be opened/);
    expect(prompts()).toEqual([]);
  });

  it("still reads what was kept before there were versions", () => {
    const old = { question: "", why: "", proof: [], sources: [], quotes: [], lessons: [], tries: 1 };
    expect(TeamWorkSchema.parse({ basis: { a: old } }).basis.a).toMatchObject({ decision: null, sheet: [], versions: [] });
  });

  it("tells the writer how earlier videos opened and how they did", async () => {
    const { itemOf, prompts, store, brand, write } = await setup();
    await write(itemOf("howto"));
    expect(prompts()[0]).not.toMatch(/<earlier_hooks>|<results>/);
    store.pastResults.set(brand.id, RESULTS);
    await write(itemOf("explainer"));
    expect(prompts()[1]).toMatch(/<earlier_hooks>\n- My soda died at the party/);
    expect(prompts()[1]).toMatch(/<results>[^]*How to Text/);
  });

  it("writes three at a time, not everything at once", async () => {
    let [now, most] = [0, 0];
    const { store, write, prompts } = await setup({
      write: (real) => async (input) => {
        most = Math.max(most, ++now);
        await new Promise((r) => setTimeout(r, 2));
        now--;
        return real(input);
      },
    });
    await write(...store.items.values());
    expect(prompts().length).toBeGreaterThan(3);
    expect(most).toBe(3);
  });

  it("picks up an idea approved while it is writing another", async () => {
    let approveNext = async () => {};
    const { store, itemOf, write, prompts } = await setup({ write: (real) => async (input) => (await approveNext(), real(input)) });
    const later = itemOf("explainer");
    approveNext = async () => ((approveNext = async () => {}), approveIdea(store, later.id));
    await write(itemOf("howto"));
    expect(prompts()).toHaveLength(2);
    expect(store.items.get(later.id)!.status).toBe("in_review");
  });

  it("does not try a script again on its own once it failed", async () => {
    let calls = 0;
    const { store, itemOf, write, run } = await setup({ write: () => async () => (calls++, Promise.reject(new Error("down"))) });
    await write(itemOf("howto"));
    await run("week", {});
    expect(calls).toBe(1);
    // "Try again" clears the note.
    await store.transition(itemOf("howto").id, "scripting", { note: null });
    await run("week", {});
    expect(calls).toBe(2);
  });

  it("says how far each video is while it works", async () => {
    const { itemOf, store, write } = await setup();
    const item = itemOf("history_story");
    const { id } = await write(item);
    const saved = store.progress.get(id)!;
    expect(saved.slice(0, 2).map((w) => w.stages[item.id])).toEqual(["research", "write"]);
    expect(saved.at(-1)!.basis).toHaveProperty(item.id); // kept even if the rest of the run is lost
  });

  it("does not lose a finished script because its progress could not be saved", async () => {
    const { itemOf, store, write } = await setup();
    store.saveProgress = async () => Promise.reject(new Error("database hiccup"));
    expect((await write(itemOf("howto"))).outcome.status).toBe("succeeded");
  });
});

describe("write it again", () => {
  it("writes a new version of a video in review", async () => {
    const { run, itemOf, prompts, projectOf, write } = await setup();
    const item = itemOf("howto");
    await write(item);
    const { outcome, result } = await run("script", { itemId: item.id });
    expect(outcome.status).toBe("succeeded");
    expect(prompts()).toHaveLength(2);
    expect(projectOf(item.id).scripts).toHaveLength(2);
    expect(TeamWorkSchema.parse(result).basis).toHaveProperty(item.id);
  });

  it("leaves a video alone that was approved while it was being written", async () => {
    let approve = () => {};
    const { run, itemOf, change, projectOf, write, store } = await setup({ write: (real) => async (input) => (approve(), real(input)) });
    const item = itemOf("howto");
    await write(item);
    approve = () => change(store.items.get(item.id)!, { status: "approved" });
    const { outcome } = await run("script", { itemId: item.id });
    expect(outcome).toMatchObject({ status: "failed", error: expect.stringMatching(/moved on/) });
    expect(projectOf(item.id).scripts).toHaveLength(1);
  });
});

describe("parseResultsCsv", () => {
  it("reads what a spreadsheet saves: quotes, thousands, percent signs and other column names", () => {
    const { videos, skipped } = parseResultsCsv(
      'Title,Category,Views,Shares,Avg watch (s),Skip rate,Caption\n"How to Stop Watching ""In This Town"" Videos",Texting,"2,115,281",255945,13.6,36.3%,"Send this, now"\nHow to Wait,,1900,8,8.1,0.509,\n,,,,,,\n',
    );
    expect(videos).toEqual([
      { title: 'How to Stop Watching "In This Town" Videos', topic: "Texting", views: 2115281, shares: 255945, avgWatchS: 13.6, skipRate: 0.363, note: "Send this, now" },
      { title: "How to Wait", views: 1900, shares: 8, avgWatchS: 8.1, skipRate: 0.509 },
    ]);
    expect(skipped).toBe(0);
  });

  it("reads rows pasted from a sheet, and counts the ones without a title or views", () => {
    expect(parseResultsCsv("Video\tViews\nA\t10\nB\tsoon\n")).toEqual({ videos: [{ title: "A", views: 10 }], skipped: 1 });
  });

  it("cuts what is too long and keeps the newest videos, so a big file still works", () => {
    const rows = Array.from({ length: 201 }, (_, i) => `${"t".repeat(400)},5,${201 - i},"a${"😀".repeat(1500)}"`);
    const { videos } = parseResultsCsv(`Title,Views,Days live,Caption\n${rows.join("\n")}`);
    expect(VideoResultsSchema.safeParse({ channel: "Ours", videos }).success).toBe(true);
    expect(videos).toHaveLength(200);
    expect(videos[0]!.note).not.toMatch(/[\uD800-\uDBFF]$/); // half an emoji cannot be stored
    expect(videos.some((v) => v.daysLive === 201)).toBe(false);
  });

  it("reads old Mac line breaks and cells that only start with a quote", () => {
    expect(parseResultsCsv("Title,Views\rA,1\rB,2").videos).toHaveLength(2);
    expect(parseResultsCsv('Title\tViews\n"Best" hook ever\t3').videos).toEqual([{ title: '"Best" hook ever', views: 3 }]);
  });

  it("ignores a rate that cannot be one", () => {
    expect(parseResultsCsv("Title,Views,Skip rate\nA,1,150").videos).toEqual([{ title: "A", views: 1 }]);
  });

  it.each([["a line break in the middle", `${"a".repeat(499_000)}\ra`], ["quotes that never close", '"a'.repeat(200_000)], ["doubled quotes", '""'.repeat(240_000)]])("stays fast on %s", (_name, text) => {
    const started = performance.now();
    expect(() => parseResultsCsv(text)).toThrow();
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it("says which columns it needs", () => {
    expect(() => parseResultsCsv("Name of thing,Number\nA,1")).toThrow(/title.*views/i);
    expect(() => parseResultsCsv("")).toThrow(/empty/i);
  });
});

describe("newestPerPost", () => {
  it("looks further back for a post that is no longer measured every day", async () => {
    const rows = [["new", 9], ["new", 8], ["new", 7], ["old", 2], ["old", 1]].map(([post_id, views]) => ({ post_id: String(post_id), views: Number(views) }));
    const found = await newestPerPost(["new", "old", "never"], async (from, to) => rows.slice(from, to + 1), 2);
    expect([...found.values()].map((r) => r.views).sort()).toEqual([2, 9]);
  });
});
