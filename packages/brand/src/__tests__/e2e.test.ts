import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { BrandBriefSchema, notesOf, HOOK_LETTERS, IDEAS_PER_BATCH, PostOptionsSchema, type Brand, type BrandBrief, type HookLetter, type Platform, type SourceDoc } from "@lore/shared";
import {
  addIdeas,
  approveIdea,
  brandAi,
  DryRunAdapter,
  fitSources,
  generateVideo,
  giveRoundBack,
  InstagramGraphAdapter,
  isDryRunId,
  makeFinal,
  makeReport,
  markPosted,
  moveVideos,
  postDue,
  postNow,
  previousMonth,
  readyAd,
  rejectIdea,
  requestChanges,
  restoreIdea,
  saveIdea,
  retryVideo,
  rewriteItem,
  scheduleVideo,
  syncMetrics,
  unscheduleVideo,
  writeScripts,
  type BrandAi,
  type PublishAdapter,
} from "../index";
import type { CheckInput, VersionCheck } from "@lore/ai";
import { fakeInstagramApi } from "../testing/fake-instagram";
import { fakeBrandModel } from "../testing/fake-model";
import { fakeTeam } from "../testing/fake-team";
import { JUNBI_BRIEF, JUNBI_SOURCES, KAZZI_BRIEF, KAZZI_SOURCES, makeBrand } from "../testing/fixtures";
import { MemoryBrandStore } from "../testing/memory-store";

/**
 * The whole of brand mode, from sources to monthly report, on the creator's own two products. The model is a stand-in
 * (answers go through the real schemas and checks); storage is in memory; posting goes to the dry run (Junbi) or to a
 * pretend Instagram through the real adapter (Kazzi Soda). The project pipeline (voice > plan > render) is simulated by
 * moving project and render rows the way the real worker would.
 */

const MIN = 60_000;
const NOTE = "This week the first batch of cards arrived and one box had the wrong colour printed on it.";
const options = (over: object = {}) => PostOptionsSchema.parse(over);
const to = (...platforms: Platform[]) => platforms.map((platform) => ({ platform, options: options() }));

class World {
  clock = { now: new Date("2026-12-04T19:00:00Z") }; // noon in Denver
  store = new MemoryBrandStore(() => this.clock.now);
  team = fakeTeam();
  finals: { projectId: string; hook: HookLetter }[] = [];
  revisions: { projectId: string; version: number; noteIds: string[] }[] = [];
  ig = fakeInstagramApi();
  brand: Brand;
  model: ReturnType<typeof fakeBrandModel>;
  ai: ReturnType<typeof brandAi>;
  adapter: PublishAdapter;

  constructor(name: string, over: Partial<Brand>, brief: BrandBrief, opts: { real?: boolean; breakFirst?: string[] } = {}) {
    this.brand = makeBrand({ name, ...over });
    this.store.addBrand(this.brand);
    this.store.styles.set(this.brand.style_version_id!, { slug: "lantern-pro", guide: "# Lantern Pro\nWarm light, medium shots." });
    this.model = fakeBrandModel({ brief, breakFirst: opts.breakFirst });
    this.ai = brandAi(this.model.client);
    this.adapter = opts.real ? new InstagramGraphAdapter({ version: "v26.0", fetch: this.ig.fetch, sleep: async () => undefined }) : new DryRunAdapter();
  }

  now = () => this.clock.now;
  later = (ms: number) => void (this.clock.now = new Date(this.clock.now.getTime() + ms));
  item = (id: string) => this.store.items.get(id)!;
  project = (itemId: string) => this.store.projects.get(this.item(itemId).project_id!)!;
  post = (itemId: string, platform: Platform = "instagram") => [...this.store.itemPosts.values()].find((p) => p.item_id === itemId && p.platform === platform)!;
  ofKind = (kind: string) => [...this.store.items.values()].find((i) => i.kind === kind)!;

  ideas = () => addIdeas({ store: this.store, finds: this.store, ai: this.ai, ...this.team, now: this.now }, { brandId: this.brand.id });
  write = (ai = this.ai) => writeScripts({ store: this.store, ai, ...this.team, now: this.now }, { brandId: this.brand.id, actor: this.brand.created_by });
  get generateDeps() {
    return { store: this.store, startVoice: this.store.startVoice, startSpecAd: this.store.startSpecAd, recommendVoice: async () => "voice_default", check: (input: CheckInput) => this.ai.check(input, { readPage: this.team.readPage }) };
  }
  reviewDeps = {
    store: this.store,
    startRevise: async (projectId: string, version: number, noteIds: string[]) => void this.revisions.push({ projectId, version, noteIds }),
    startFinal: async (projectId: string, hook: HookLetter) => void this.finals.push({ projectId, hook }),
  };
  move = () => moveVideos({ store: this.store, now: this.now });
  postDue = () => postDue({ store: this.store, adapterFor: () => this.adapter, now: this.now });
  schedule = (itemId: string, date: string, time = "18:00", posts = to("instagram")) => scheduleVideo(this.store, { brandId: this.brand.id, itemId, schedule: { date, time, posts } }, this.now());

  /** What the voice, plan, revise, sound and render steps do to the database, minus the work. */
  runPipelines(flagged: (projectId: string) => number = () => 0) {
    for (const p of this.store.projects.values()) {
      if (p.status === "voicing") Object.assign(p, { status: "ready", version: 1, voiceRunId: "run-1" });
    }
    for (const r of this.revisions.splice(0)) Object.assign(this.store.projects.get(r.projectId)!, { status: "ready", version: r.version + 1, openNotes: [] });
    for (const f of this.finals.splice(0)) {
      this.store.renders.push({ id: randomUUID(), projectId: f.projectId, kind: "final", hook: f.hook, status: "succeeded", error: null, createdAt: new Date(this.clock.now.getTime() + 1) });
      this.store.qaJobs.push({ projectId: f.projectId, kind: "final", status: "succeeded", flagged: flagged(f.projectId), createdAt: new Date(this.clock.now.getTime() + 2) });
    }
  }

  connect(platform: Platform = "instagram") {
    const account = { id: randomUUID(), platform, externalId: "1789", handle: "test.account", accessToken: "IGAA_test" };
    this.store.addAccount(account, { brandId: this.brand.id, platform });
    return account;
  }

  /** Takes one idea as far as Review. */
  async toReview(kind = "howto") {
    const { id } = this.ofKind(kind);
    await approveIdea(this.store, id);
    await this.write();
    await generateVideo(this.generateDeps, { itemId: id });
    this.runPipelines();
    await this.move();
    expect(this.item(id).status).toBe("draft_ready");
    return id;
  }
  async toFinished(kind = "howto") {
    const id = await this.toReview(kind);
    await makeFinal(this.reviewDeps, id, this.now());
    this.runPipelines();
    await this.move();
    expect(this.item(id).status).toBe("finished");
    return id;
  }
}

async function runBrand(opts: { name: string; sources: SourceDoc[]; brief: BrandBrief; brand: Partial<Brand>; real: boolean }) {
  const w = new World(opts.name, opts.brand, opts.brief, { real: opts.real });
  const { store, brand, ig } = w;

  // ---- 1. the Brand Brief, written from the sources and approved by the founder ----
  const { docs, used } = fitSources(opts.sources);
  const brief = await w.ai.brief({ name: opts.name, sources: docs });
  expect(BrandBriefSchema.safeParse(brief).success).toBe(true);
  expect(used.length).toBe(opts.sources.length);
  const briefId = store.addBrief(brand.id, brief, true);

  // ---- 2. Video ideas: a batch without dates, and more on request ----
  expect(await w.ideas()).toEqual({ created: IDEAS_PER_BATCH });
  const items = [...store.items.values()].sort((a, b) => a.slot - b.slot);
  expect(new Set(items.map((i) => i.kind))).toEqual(new Set(["history_story", "howto", "explainer"]));
  // A true story comes with the page that backs it up.
  for (const i of items) expect(notesOf(i).sources).toHaveLength(i.kind === "history_story" ? 1 : 0);
  expect(items.every((i) => i.brief_id === briefId && i.status === "idea" && i.scheduled_for === null)).toBe(true);
  expect(await w.ideas()).toEqual({ created: IDEAS_PER_BATCH });
  expect([...store.items.values()].map((i) => i.slot).sort((a, b) => a - b)).toEqual(Array.from({ length: 2 * IDEAS_PER_BATCH }, (_, i) => i));

  // A rejected idea is gone, and can be brought back.
  const rejected = items.at(-1)!;
  await rejectIdea(store, rejected.id);
  expect(w.item(rejected.id).status).toBe("skipped");
  await expect(approveIdea(store, rejected.id)).rejects.toThrow(/already/);
  await restoreIdea(store, rejected.id);
  expect(w.item(rejected.id).status).toBe("idea");

  // A saved idea is kept: it can go back, be rejected and brought back as saved, or be approved like any other.
  await saveIdea(store, rejected.id);
  expect(w.item(rejected.id).status).toBe("saved");
  await expect(saveIdea(store, rejected.id)).rejects.toThrow(/already/);
  await restoreIdea(store, rejected.id);
  expect(w.item(rejected.id).status).toBe("idea");
  await saveIdea(store, rejected.id);
  await rejectIdea(store, rejected.id);
  await restoreIdea(store, rejected.id, "saved");
  expect(w.item(rejected.id).status).toBe("saved");

  // Build-in-public waits for the founder's own words.
  const chosen = [...store.items.values()].sort((a, b) => a.slot - b.slot).slice(0, 5);
  const build = chosen.at(-1)!;
  store.items.set(build.id, { ...build, kind: "build_in_public" });
  await expect(approveIdea(store, build.id)).rejects.toThrow(/what happened this week/);
  store.items.set(build.id, { ...build, kind: "build_in_public", founder_note: NOTE, hook_draft: {} });
  for (const i of chosen) await approveIdea(store, i.id);

  // ---- 3. Video generation: the first draft of every approved script is written ----
  const written = await w.write();
  expect(written.failed).toEqual([]);
  expect([...written.made].sort()).toEqual(chosen.map((i) => i.id).sort());
  expect(Object.keys(written.basis).sort()).toEqual([...written.made].sort());
  for (const { id } of chosen) {
    const item = w.item(id);
    const project = w.project(id);
    expect(item.status).toBe("in_review");
    expect(project.styleVersionId).toBe(brand.style_version_id);
    expect(project.format).toBe({ history_story: "story", howto: "howto", explainer: "explainer", build_in_public: "brand" }[item.kind]);
    expect(project.scripts[0]!.lines.length).toBeGreaterThan(5);
    expect(project.hooks.length).toBeGreaterThan(0);
    expect(item.chosen_hook).toMatch(/^[A-E]$/);
    // Stories rest on a page that was opened; the rest come from the brief.
    expect(project.scripts[0]!.lines.some((l) => l.source_url)).toBe(item.kind === "history_story");
  }
  expect(w.model.calls.filter((c) => c.tool === "submit_versions" && c.prompt.includes(NOTE))).toHaveLength(1);

  // An edit without any lines is refused, and nothing is made.
  const [first, second, ...rest] = chosen as [typeof build, typeof build, ...(typeof build)[]];
  await expect(generateVideo(w.generateDeps, { itemId: first.id, edits: { lines: [] } })).rejects.toThrow(/at least one line/);
  expect(store.voiceStarts).toHaveLength(0);

  // The founder edits a line, picks another hook, and generates. A double click does nothing.
  const lines = w.project(first.id).scripts[0]!.lines.map((l, i) => (i === 0 ? { ...l, line: "A line the founder rewrote in their own words." } : l));
  // A caption from before they were dropped does not go out: nobody can see it any more.
  await store.transition(first.id, "in_review", { caption: "An old caption." });
  await generateVideo(w.generateDeps, { itemId: first.id, edits: { lines, hook: { letter: "B", spoken: "Would you drink a soda menu", on_screen: "Soda menu" } } });
  expect(w.project(first.id).scripts[0]!.lines[0]!.line).toBe("A line the founder rewrote in their own words.");
  expect(w.item(first.id)).toMatchObject({ status: "approved", chosen_hook: "B", caption: "" });
  expect(await generateVideo(w.generateDeps, { itemId: first.id })).toEqual({ alreadyGenerated: true });
  expect(store.voiceStarts).toHaveLength(1);

  // One video gets its own style and voice.
  const otherStyle = "33333333-3333-4333-8333-333333333333";
  // Another version than the saved one: all its hooks take the place of the old ones.
  const other = [{ letter: "A" as const, formula: "Funny", spoken: "He sold a hat full of soda.", on_screen: "A hat", score: 5 }];
  await generateVideo(w.generateDeps, { itemId: second.id, edits: { styleVersionId: otherStyle, voiceId: "voice_picked", hooks: other, hook: { letter: "A", spoken: other[0]!.spoken, on_screen: "" } } });
  expect(w.store.projects.get(w.store.items.get(second.id)!.project_id!)!.hooks).toEqual([{ ...other[0], on_screen: "", approved: true }]);
  expect(w.project(second.id)).toMatchObject({ styleVersionId: otherStyle, voiceId: "voice_picked" });
  for (const i of rest) await generateVideo(w.generateDeps, { itemId: i.id });

  // ---- 4. Generating, then Review ----
  expect(await w.move()).toMatchObject({ checked: 5, ready: 0 });
  w.runPipelines();
  expect(await w.move()).toMatchObject({ ready: 5 });
  expect(await w.move()).toMatchObject({ checked: 0 });

  // One round of changes on the first, none on the others, then the finals.
  w.project(first.id).openNotes = ["note-1"];
  expect(await requestChanges(w.reviewDeps, first.id)).toEqual({ round: 1 });
  w.runPipelines();
  await w.move();
  for (const i of chosen) await makeFinal(w.reviewDeps, i.id, w.now());
  expect(w.finals.map((f) => f.hook)).toEqual(chosen.map((i) => w.item(i.id).chosen_hook));
  const flagged = w.item(rest[0]!.id).project_id;
  w.runPipelines((p) => (p === flagged ? 2 : 0));
  expect(await w.move()).toMatchObject({ finished: 5 });
  expect(w.item(rest[0]!.id)).toMatchObject({ status: "finished", note: expect.stringContaining("flagged 2 things") });

  // ---- 5. Calendar: a day for each; one stays unscheduled ----
  await expect(w.schedule(first.id, "2026-12-07")).rejects.toThrow(/Instagram is not connected/);
  w.connect();
  const scheduled = chosen.slice(0, 4);
  for (const [n, i] of scheduled.entries()) await w.schedule(i.id, `2026-12-0${n + 6}`);
  expect(w.item(first.id).scheduled_for).toBe("2026-12-07T01:00:00.000Z"); // 18:00 in Denver
  expect((await w.postDue()).posted).toBe(0); // not due yet
  for (const i of scheduled) {
    w.clock.now = new Date(Date.parse(w.item(i.id).scheduled_for!) + 2 * MIN);
    expect((await w.postDue()).posted).toBe(1);
    expect(w.item(i.id).status).toBe("posted");
    expect(w.project(i.id).status).toBe("posted");
    expect((await w.postDue()).posted).toBe(0); // and never twice
  }
  expect(new Set(store.posts.map((p) => p.externalId)).size).toBe(scheduled.length);
  expect(store.posts.every((p) => p.isTrial)).toBe(true);
  if (opts.real) {
    expect(ig.published).toHaveLength(scheduled.length);
    expect(ig.published.every((p) => p.trial === '{"graduation_strategy":"MANUAL"}')).toBe(true);
    expect(ig.published[0]!.caption).toBe("");
  } else {
    expect(store.posts.every((p) => isDryRunId(p.externalId))).toBe(true);
  }

  // ---- 6. numbers, then the monthly report ----
  w.clock.now = new Date("2026-12-15T12:00:00Z");
  await syncMetrics({ store, adapterFor: () => w.adapter, now: w.now });
  w.clock.now = new Date("2026-12-31T12:00:00Z");
  let views = 1000;
  for (const m of ig.metrics.values()) Object.assign(m, { views: (views += 1500), likes: 90, comments: 6, shares: 11, saves: 24 });
  ig.state.followers = 361;
  const sync = await syncMetrics({ store, adapterFor: () => w.adapter, now: w.now });
  expect(sync).toMatchObject({ errors: [], posts: opts.real ? scheduled.length : 0 });

  const month = previousMonth("2027-01-02");
  const report = await makeReport({ store, ai: w.ai }, { brandId: brand.id, month });
  const saved = store.reports.get(`${brand.id}:${month}`)!;
  expect(report.narrativeError).toBeUndefined();
  expect(saved.stats.planned).toBe(scheduled.length);
  if (opts.real) {
    expect(saved.stats).toMatchObject({ posted: scheduled.length, dry_run_posts: 0, likes: 90 * scheduled.length, followers_start: 250, followers_end: 361 });
    expect(saved.stats.views).toBe([...ig.metrics.values()].reduce((n, m) => n + m.views, 0));
    expect(saved.narrative!.headline).toContain(String(saved.stats.views));
  } else {
    // A dry run posts nothing, so nothing is counted, and no one is told a story about numbers that do not exist.
    expect(saved.stats).toMatchObject({ posted: 0, dry_run_posts: scheduled.length, views: 0 });
    expect(saved.narrative).toBeNull();
  }
}

describe("brand mode, end to end", () => {
  it("Kazzi Soda: website source, trial reels through the Instagram adapter, a real report", async () => {
    await runBrand({ name: "Kazzi Soda", sources: KAZZI_SOURCES, brief: KAZZI_BRIEF, brand: { source_url: "https://homesodabar.com/" }, real: true });
  });

  it("Junbi: repository source, dry-run posting, no invented numbers", async () => {
    await runBrand({
      name: "Junbi",
      sources: JUNBI_SOURCES,
      brief: JUNBI_BRIEF,
      brand: { source_kind: "github", source_url: "https://github.com/junbi/junbi", github_installation_id: randomUUID(), github_repo: "junbi/junbi" },
      real: false,
    });
  });
});

async function ready(opts: { real?: boolean; breakFirst?: string[] } = {}) {
  const w = new World("Kazzi Soda", {}, KAZZI_BRIEF, opts);
  w.store.addBrief(w.brand.id, KAZZI_BRIEF);
  await w.ideas();
  return w;
}

describe("ideas and scripts", () => {
  it("will not make anything before the brief is approved", async () => {
    const w = new World("Kazzi Soda", {}, KAZZI_BRIEF);
    await expect(w.ideas()).rejects.toThrow(/Approve the Brand Brief/);
    await expect(w.write()).rejects.toThrow(/Approve the Brand Brief/);
  });

  it("writes scripts before any style is picked, and asks for one only to make the video", async () => {
    const w = await ready();
    w.store.brands.set(w.brand.id, { ...w.brand, style_version_id: null });
    const { id } = w.ofKind("howto");
    await approveIdea(w.store, id);
    expect((await w.write()).made).toEqual([id]);
    await expect(generateVideo(w.generateDeps, { itemId: id })).rejects.toThrow(/Pick a style/);
    expect(w.item(id).status).toBe("in_review");
    await generateVideo(w.generateDeps, { itemId: id, edits: { styleVersionId: "33333333-3333-4333-8333-333333333333" } });
    expect(w.item(id).status).toBe("approved");
  });

  it("makes the model fix an invalid answer instead of saving it (the golden rule)", async () => {
    const w = await ready({ breakFirst: ["submit_versions", "submit_ideas"] });
    expect(w.model.calls.filter((c) => c.tool === "submit_ideas")).toHaveLength(2);
    const { id } = w.ofKind("howto");
    await approveIdea(w.store, id);
    expect((await w.write()).failed).toEqual([]);
    expect(w.model.calls.filter((c) => c.tool === "submit_versions").length).toBeGreaterThanOrEqual(2);
    expect(w.item(id).status).toBe("in_review");
  });

  it("keeps going when one script cannot be written, and says why on that video", async () => {
    const w = await ready();
    for (const kind of ["howto", "explainer"]) await approveIdea(w.store, w.ofKind(kind).id);
    let n = 0;
    const r = await w.write({ ...w.ai, versions: async (input) => (n++ === 0 ? Promise.reject(new Error("the model is down")) : w.ai.versions(input)) });
    expect(r).toMatchObject({ made: [expect.any(String)], failed: [expect.any(Object)] });
    const failedId = r.failed[0]!.itemId;
    expect(w.item(failedId)).toMatchObject({ status: "scripting", note: expect.stringContaining("Something went wrong on our side") });
    // What went wrong inside stays out of the founder's view.
    expect(w.item(failedId).note).not.toContain("the model is down");
    // Trying again picks up the half-made video instead of making a second project.
    await w.store.transition(failedId, "scripting", { note: null });
    expect((await w.write()).made).toEqual([failedId]);
    expect(w.store.projects.size).toBe(2);
  });

  it("writes a script again as a new version", async () => {
    const w = await ready();
    const { id } = w.ofKind("howto");
    await approveIdea(w.store, id);
    await w.write();
    await rewriteItem({ store: w.store, ai: w.ai, ...w.team }, { brandId: w.brand.id, itemId: id, actor: "u" });
    expect(w.project(id).scripts.map((s) => s.version)).toEqual([1, 2]);
    expect(w.item(id).status).toBe("in_review");
  });

  it("only offers hooks A to E", () => {
    expect(HOOK_LETTERS).toEqual(["A", "B", "C", "D", "E"]);
  });
});

describe("the fact check before a video is made", () => {
  const hook = { letter: "A" as const, spoken: "Our own words about soda.", on_screen: "" };
  async function toCheck(found: Partial<VersionCheck>) {
    const w = await ready();
    const { id } = w.ofKind("howto");
    await approveIdea(w.store, id);
    await w.write();
    const [line] = w.project(id).scripts[0]!.lines;
    const change = { item: "Line 1", before: line!.line, after: "The right words.", why: "The brief does not say so." };
    let checks = 0;
    const deps = { ...w.generateDeps, check: async () => (checks++, { changes: [change], warning: "", proof: [], ...found }) };
    const texts = () => [...w.project(id).scripts[0]!.lines.map((l) => l.line), ...w.project(id).hooks.flatMap((h) => [h.spoken, h.on_screen])];
    return { w, id, change, deps, texts, count: () => checks };
  }

  it("shows what was wrong first and makes nothing, then goes on with what the founder kept", async () => {
    const { w, id, change, deps, texts, count } = await toCheck({});
    expect(await generateVideo(deps, { itemId: id, edits: { hook } })).toEqual({ alreadyGenerated: false, review: { changes: [change], warning: "" } });
    expect(w.item(id).status).toBe("in_review");
    expect(w.item(id).hook_spoken).not.toBe(hook.spoken);
    // They keep their own words: they have seen what was wrong with them.
    expect(await generateVideo(deps, { itemId: id, edits: { hook, seen: [...texts(), hook.spoken] } })).toEqual({ alreadyGenerated: false });
    expect(count()).toBe(1);
    expect(w.item(id).status).toBe("approved");
  });

  it("checks again when they wrote something new, and leaves alone what they have seen", async () => {
    const { w, id, deps, texts, count } = await toCheck({});
    expect(await generateVideo(deps, { itemId: id, edits: { hook, seen: texts() } })).toEqual({ alreadyGenerated: false });
    expect(count()).toBe(1);
    expect(w.item(id).status).toBe("approved");
  });

  it("stops for a warning about the whole video", async () => {
    const { w, id, deps } = await toCheck({ changes: [], warning: "This never happened." });
    expect((await generateVideo(deps, { itemId: id })).review).toEqual({ changes: [], warning: "This never happened." });
    expect(w.store.voiceStarts).toEqual([]);
  });

  it("never makes a video that could not be checked", async () => {
    const { w, id, deps } = await toCheck({});
    await expect(generateVideo({ ...deps, check: async () => Promise.reject(new Error("529")) }, { itemId: id })).rejects.toThrow(/could not be checked/);
    expect(w.item(id).status).toBe("in_review");
  });
});

describe("generating and review", () => {
  it("allows two rounds of changes, then only the final", async () => {
    const w = await ready();
    const id = await w.toReview();
    for (const round of [1, 2]) {
      w.project(id).openNotes = [`note-${round}`];
      expect(await requestChanges(w.reviewDeps, id)).toEqual({ round });
      expect(w.item(id).status).toBe("approved"); // back in Generating
      expect(w.revisions).toEqual([{ projectId: w.item(id).project_id, version: round, noteIds: [`note-${round}`] }]);
      expect((await w.move()).ready).toBe(0); // the old version does not count as the new one
      w.runPipelines();
      expect((await w.move()).ready).toBe(1);
    }
    w.project(id).openNotes = ["note-3"];
    await expect(requestChanges(w.reviewDeps, id)).rejects.toThrow(/Both rounds/);
    expect(w.item(id)).toMatchObject({ status: "draft_ready", revision_rounds: 2 });
    await makeFinal(w.reviewDeps, id, w.now());
    expect(w.item(id).status).toBe("rendering");
  });

  it("does not use a round without a note, on a double click, or when it could not start", async () => {
    const w = await ready();
    const id = await w.toReview();
    await expect(requestChanges(w.reviewDeps, id)).rejects.toThrow(/at least one note/);
    w.project(id).openNotes = ["n"];
    const down = { ...w.reviewDeps, startRevise: async () => Promise.reject(new Error("queue down")) };
    await expect(requestChanges(down, id)).rejects.toThrow(/could not be started/);
    expect(w.item(id)).toMatchObject({ status: "draft_ready", revision_rounds: 0 });
    expect(w.project(id).status).toBe("ready");

    const both = await Promise.allSettled([requestChanges(w.reviewDeps, id), requestChanges(w.reviewDeps, id)]);
    expect(both.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(w.item(id).revision_rounds).toBe(1);
  });

  it("gives the round back when the notes could not be applied", async () => {
    const w = await ready();
    const id = await w.toReview();
    w.project(id).openNotes = ["n"];
    await requestChanges(w.reviewDeps, id);
    expect(await giveRoundBack(w.store, w.item(id).project_id!, "We could not work out this note.")).toBe(true);
    expect(w.item(id)).toMatchObject({ status: "draft_ready", revision_rounds: 0, note: "We could not work out this note." });
    expect(await giveRoundBack(w.store, w.item(id).project_id!, "again")).toBe(false);

    // The same when the notes were lost on the way (the worker was off) and the founder presses "Try again".
    await requestChanges(w.reviewDeps, id);
    w.later(25 * 60 * MIN);
    expect((await w.move()).failed).toBe(1);
    const never = async () => expect.unreachable();
    await retryVideo({ store: w.store, startVoice: never, startSpecAd: never, startPlan: never, startDraft: never }, id);
    expect(w.item(id)).toMatchObject({ status: "draft_ready", revision_rounds: 0 });
    expect(w.project(id).status).toBe("ready");
  });

  it("goes back to Review when a final fails, without touching the others", async () => {
    const w = await ready();
    const [one, two] = [await w.toReview("howto"), await w.toReview("explainer")];
    for (const id of [one, two]) await makeFinal(w.reviewDeps, id, w.now());
    const bad = w.finals.shift()!;
    w.store.renders.push({ id: randomUUID(), projectId: bad.projectId, kind: "final", hook: bad.hook, status: "failed", error: "out of memory", createdAt: new Date(w.now().getTime() + 1) });
    w.runPipelines();
    expect(await w.move()).toMatchObject({ failed: 1, finished: 1 });
    expect(w.item(one)).toMatchObject({ status: "draft_ready", note: expect.stringContaining("try the final again") });
    expect(w.item(two).status).toBe("finished");
    await expect(makeFinal({ ...w.reviewDeps, startFinal: async () => Promise.reject(new Error("no")) }, one, w.now())).rejects.toThrow(/could not be started/);
    expect(w.item(one).status).toBe("draft_ready");
    await makeFinal(w.reviewDeps, one, w.now());
    await expect(makeFinal(w.reviewDeps, one, w.now())).rejects.toThrow(/not in Review/);
  });

  it("carries on from the last step that worked", async () => {
    const w = await ready();
    const { id } = w.ofKind("howto");
    await approveIdea(w.store, id);
    await w.write();
    const failing = { ...w.generateDeps, startVoice: async () => Promise.reject(new Error("voice down")) };
    await expect(generateVideo(failing, { itemId: id })).rejects.toThrow(/voice could not be started/);
    expect(w.item(id)).toMatchObject({ status: "failed" });

    const calls: string[] = [];
    const deps = {
      store: w.store,
      startVoice: async () => void calls.push("voice"),
      startSpecAd: async () => void calls.push("ad"),
      startPlan: async (_p: string, run: string) => void calls.push(`plan ${run}`),
      startDraft: async () => void calls.push("draft"),
    };
    const failAgain = () => w.store.transition(id, "approved", { status: "failed", note: "x" });
    await retryVideo(deps, id);
    expect(w.item(id)).toMatchObject({ status: "approved", note: null });
    expect(w.project(id).status).toBe("voicing");
    await expect(retryVideo(deps, id)).rejects.toThrow(/not waiting/);
    await failAgain();
    w.project(id).voiceRunId = "run-7";
    await retryVideo(deps, id);
    await failAgain();
    w.project(id).version = 1;
    await retryVideo(deps, id);
    expect(calls).toEqual(["voice", "plan run-7", "draft"]);
  });
});

describe("a spec ad", () => {
  /** An explainer idea, asked for as a spec ad, approved. */
  async function approved() {
    const w = await ready();
    const { id } = w.ofKind("explainer");
    w.store.items.set(id, { ...w.item(id), purpose: "spec_ad" });
    await approveIdea(w.store, id);
    return { w, id };
  }
  const atOnce = async () => {
    const { w, id } = await approved();
    await readyAd(w.store, { brand: w.brand, item: w.item(id), actor: w.brand.created_by });
    return { w, id };
  };
  const noModel = new Proxy({} as BrandAi, { get: () => () => expect.unreachable() });

  it("is ready as soon as its idea is approved, with nothing written for it", async () => {
    const { w, id } = await atOnce();
    expect(w.item(id)).toMatchObject({ status: "in_review", chosen_hook: "A", hook_spoken: w.item(id).title });
    expect(w.project(id).scripts.at(-1)!.lines).toEqual([{ line: w.item(id).idea }]);
  });

  it("is made ready by the run that writes scripts when that did not work, still without a model", async () => {
    const { w, id } = await approved();
    await w.write(noModel);
    expect(w.item(id)).toMatchObject({ status: "in_review", note: null });
    await expect(rewriteItem({ store: w.store, ai: noModel, ...w.team, now: w.now }, { brandId: w.brand.id, itemId: id, actor: w.brand.created_by })).rejects.toThrow(/no script to write again/);
  });

  it("is made from what they say it should cover, without a fact check, a style or a voice", async () => {
    const { w, id } = await atOnce();
    w.project(id).styleVersionId = null;
    const lines = [{ line: "Show how a card becomes a drink." }];
    expect(await generateVideo({ ...w.generateDeps, check: () => expect.unreachable() }, { itemId: id, edits: { lines } })).toEqual({ alreadyGenerated: false });
    expect(w.project(id).scripts.at(-1)!.lines).toEqual(lines);
    expect(w.store.adStarts).toEqual([w.item(id).project_id]);
    expect(w.store.voiceStarts).toEqual([]);
    expect(w.project(id).status).toBe("planning");
  });

  it.each([["says nothing", [], /needs words/], ["is a whole script", [{ line: "word ".repeat(200) }], /at most 800 characters/]])("does not start when what it should cover %s", async (_, lines, problem) => {
    const { w, id } = await atOnce();
    await expect(generateVideo(w.generateDeps, { itemId: id, edits: { lines } })).rejects.toThrow(problem);
    expect(w.store.adStarts).toEqual([]);
  });

  it("is filmed again, or only drawn again, when it failed", async () => {
    const { w, id } = await atOnce();
    await expect(generateVideo({ ...w.generateDeps, startSpecAd: async () => Promise.reject(new Error("down")) }, { itemId: id })).rejects.toThrow(/The ad could not be started/);
    const calls: string[] = [];
    const never = async () => expect.unreachable();
    const deps = { store: w.store, startVoice: never, startPlan: never, startSpecAd: async () => void calls.push("ad"), startDraft: async () => void calls.push("draft") };
    await retryVideo(deps, id);
    expect(w.project(id).status).toBe("planning");
    await w.store.transition(id, "approved", { status: "failed", note: "x" });
    w.project(id).version = 1;
    await retryVideo(deps, id);
    expect(calls).toEqual(["ad", "draft"]);
  });
});

describe("the calendar", () => {
  it("moves a video, takes it off, and refuses a time that has passed", async () => {
    const w = await ready();
    const id = await w.toFinished();
    await expect(w.schedule(id, "2026-12-01", "18:00", [])).rejects.toThrow(/has passed/);
    await expect(w.schedule(id, "tomorrow")).rejects.toThrow(/Pick a day/);
    w.connect();
    await w.schedule(id, "2026-12-10");
    await w.schedule(id, "2026-12-12", "09:30");
    expect(w.item(id).scheduled_for).toBe("2026-12-12T16:30:00.000Z");
    expect(w.store.itemPosts.size).toBe(1);
    await unscheduleVideo(w.store, id);
    expect(w.item(id)).toMatchObject({ status: "finished", scheduled_for: null });
    expect(w.store.itemPosts.size).toBe(0);
  });

  it("only takes finished videos", async () => {
    const w = await ready();
    w.connect();
    await expect(w.schedule(await w.toReview(), "2026-12-10")).rejects.toThrow(/cannot be moved/);
  });

  it("lets the founder mark a video posted by hand, but not one that posts on its own", async () => {
    const w = await ready();
    const id = await w.toFinished();
    await w.schedule(id, "2026-12-10", "18:00", []);
    await markPosted(w.store, id, w.now());
    expect(w.item(id).status).toBe("posted");

    w.connect();
    const other = await w.toFinished("explainer");
    await w.schedule(other, "2026-12-11");
    await expect(markPosted(w.store, other, w.now())).rejects.toThrow(/set to post on its own/);
  });

  it("asks who can see it before a TikTok is scheduled", async () => {
    const w = await ready();
    w.connect("tiktok");
    const id = await w.toFinished();
    await expect(w.schedule(id, "2026-12-10", "18:00", to("tiktok"))).rejects.toThrow(/who can see/);
    await expect(w.schedule(id, "2026-12-10", "18:00", [{ platform: "tiktok", options: options({ privacy: "SELF_ONLY", paid_partnership: true }) }])).rejects.toThrow(/paid partnership/);
    await w.schedule(id, "2026-12-10", "18:00", [{ platform: "tiktok", options: options({ privacy: "PUBLIC_TO_EVERYONE" }) }]);
    expect(w.post(id, "tiktok").options).toMatchObject({ privacy: "PUBLIC_TO_EVERYONE" });
  });

  it("is posted only once every platform has it", async () => {
    const w = await ready();
    w.connect("instagram");
    const youtube = w.connect("youtube");
    const id = await w.toFinished();
    await postNow(w.store, { brandId: w.brand.id, itemId: id, posts: to("instagram", "youtube") }, w.now());
    w.store.accounts.delete(youtube.id);
    expect(await w.postDue()).toMatchObject({ posted: 1, attention: 1 });
    expect(w.item(id).status).toBe("scheduled");
    expect(w.post(id, "youtube")).toMatchObject({ status: "needs_attention", note: expect.stringContaining("YouTube") });
    w.store.accounts.set(youtube.id, youtube);
    await postNow(w.store, { brandId: w.brand.id, itemId: id, posts: to("instagram", "youtube") }, w.now());
    expect(await w.postDue()).toMatchObject({ checked: 1, posted: 1 }); // Instagram is not posted again
    expect(w.item(id).status).toBe("posted");
  });
});

describe("posting, when things go wrong", () => {
  async function due() {
    const w = await ready({ real: true });
    const account = w.connect();
    const id = await w.toFinished();
    await w.schedule(id, "2026-12-10");
    w.clock.now = new Date(Date.parse(w.item(id).scheduled_for!) + MIN);
    return { w, id, account, ig: w.ig };
  }

  it("retries a failure later, and posts once when it recovers", async () => {
    const { w, id, ig } = await due();
    ig.state.failPublishWith = { status: 400, code: 4, message: "Application request limit reached" };
    await w.postDue();
    expect(w.post(id)).toMatchObject({ status: "scheduled", attempts: 1, note: expect.stringContaining("Will try again") });
    await w.postDue(); // too soon: waits
    expect(w.post(id).attempts).toBe(1);
    ig.state.failPublishWith = undefined;
    w.later(11 * MIN);
    await w.postDue();
    expect(w.item(id).status).toBe("posted");
    expect(ig.published).toHaveLength(1);
  });

  it("gives up after three failures and says so", async () => {
    const { w, id, ig } = await due();
    ig.state.failPublishWith = { status: 503, code: 2, message: "temporary" };
    for (let i = 0; i < 4; i++) {
      await w.postDue();
      w.later(11 * MIN);
    }
    expect(w.post(id)).toMatchObject({ status: "failed", attempts: 3 });
    expect(ig.published).toHaveLength(0);
  });

  it("stops and asks to reconnect when the sign-in has expired", async () => {
    const { w, id, ig, account } = await due();
    ig.state.tokenValid = false;
    await w.postDue();
    expect(w.post(id)).toMatchObject({ status: "needs_attention", note: expect.stringContaining("Connect the account again") });
    expect(w.store.accounts.get(account.id)!.expired).toBe(true);
  });

  it("does not post twice when two schedulers run at once", async () => {
    const { w, ig } = await due();
    const [a, b] = await Promise.all([w.postDue(), w.postDue()]);
    expect(a.posted + b.posted).toBe(1);
    expect(ig.published).toHaveLength(1);
  });

  it("finishes the bookkeeping, not a second post, if recording the post failed once", async () => {
    const { w, id, ig } = await due();
    const original = w.store.recordPost.bind(w.store);
    let calls = 0;
    w.store.recordPost = async (args) => {
      if (calls++ === 0) throw new Error("database went away");
      return original(args);
    };
    expect((await w.postDue()).errors).toHaveLength(1);
    expect(w.post(id)).toMatchObject({ status: "posting", publish_token: expect.stringMatching(/^published:M/) });
    await w.postDue();
    expect(w.item(id).status).toBe("posted");
    expect(ig.published).toHaveLength(1);
    expect(w.store.posts).toHaveLength(1);
  });

  it("does not post twice when the video is moved while Instagram may already have it", async () => {
    const { w, id, ig } = await due();
    const account = w.post(id).social_account_id;
    await w.store.claimPost(w.post(id).id, new Date(0));
    ig.fetch(`https://graph.instagram.com/v26.0/1789/media`, { method: "POST", body: new URLSearchParams({ media_type: "REELS", video_url: "https://files.test/x.mp4", caption: "c" }).toString() });
    await w.store.changePost(w.post(id).id, "posting", { status: "scheduled", publish_token: "C1" });
    await unscheduleVideo(w.store, id);
    await postNow(w.store, { brandId: w.brand.id, itemId: id, posts: to("instagram") }, w.now());
    expect(w.post(id)).toMatchObject({ publish_token: "C1", attempts: 0, social_account_id: account });
    await w.postDue();
    expect(w.item(id).status).toBe("posted");
    expect(ig.published).toHaveLength(1);
  });

  it("does not let a slow run change a post another run took over", async () => {
    const { w, id } = await due();
    const post = w.post(id).id;
    const first = await w.store.claimPost(post, new Date(0));
    w.later(20 * MIN);
    await w.store.claimPost(post, new Date(w.now().getTime() - 15 * MIN));
    expect(await w.store.changePost(post, "posting", { publish_token: "slow" }, first!.attempts)).toBe(false);
    expect(w.post(id).publish_token).toBeNull();
  });

  it("takes over a post whose run died mid-way and never uploads the video twice", async () => {
    const { w, id, ig } = await due();
    // A run claimed it, made the container, and died.
    await w.store.claimPost(w.post(id).id, new Date(0));
    await w.store.changePost(w.post(id).id, "posting", { publish_token: "C1" });
    ig.fetch(`https://graph.instagram.com/v26.0/1789/media`, { method: "POST", body: new URLSearchParams({ media_type: "REELS", video_url: "https://files.test/x.mp4", caption: "c" }).toString() });
    w.later(20 * MIN);
    await w.postDue();
    expect(w.item(id).status).toBe("posted");
    expect(ig.published).toHaveLength(1);
  });
});
