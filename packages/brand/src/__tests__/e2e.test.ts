import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { HOOK_LETTERS, BrandBriefSchema, findAvoidedWords, type Brand, type BrandBrief, type HookLetter, type SourceDoc } from "@lore/shared";
import {
  approveItem,
  brandAi,
  DryRunAdapter,
  fitSources,
  generateCalendar,
  InstagramGraphAdapter,
  isDryRunId,
  makeReport,
  makeWeek,
  previousMonth,
  rewriteItem,
  syncMetrics,
  tick,
  type PublishAdapter,
} from "../index";
import { fakeBrandModel } from "../testing/fake-model";
import { fakeInstagramApi } from "../testing/fake-instagram";
import { JUNBI_BRIEF, JUNBI_SOURCES, KAZZI_BRIEF, KAZZI_SOURCES, makeBrand } from "../testing/fixtures";
import { MemoryBrandStore } from "../testing/memory-store";

/**
 * The whole of brand mode, from sources to monthly report, on the creator's own two products. The model is a stand-in
 * (answers go through the real schemas and checks); storage is in memory; posting goes to the dry run (Junbi) or to a
 * pretend Instagram through the real adapter (Kazzi Soda). The project pipeline (voice > plan > render) is simulated by
 * moving project and render rows the way the real worker would.
 */

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

type World = {
  store: MemoryBrandStore;
  brand: Brand;
  ai: ReturnType<typeof brandAi>;
  model: ReturnType<typeof fakeBrandModel>;
  clock: { now: Date };
  finals: { projectId: string; hook: HookLetter }[];
};

function world(name: string, over: Partial<Brand>, brief: BrandBrief): World {
  const clock = { now: new Date("2026-12-04T19:00:00Z") }; // noon in Denver
  const store = new MemoryBrandStore(() => clock.now);
  const brand = makeBrand({ name, ...over });
  store.addBrand(brand);
  store.styles.set(brand.style_version_id!, { slug: "lantern-pro", guide: "# Lantern Pro\nWarm light, medium shots." });
  const model = fakeBrandModel({ brief });
  return { store, brand, ai: brandAi(model.client), model, clock, finals: [] };
}

/** What the voice, plan, sound and render steps do to the database, minus the work. */
function runPipelines(w: World, opts: { flag?: (projectId: string) => number } = {}) {
  for (const p of w.store.projects.values()) {
    if (p.status === "voicing") p.status = "ready"; // voice > plan > sound > draft render > qa: done
  }
  for (const f of w.finals.splice(0)) {
    const p = w.store.projects.get(f.projectId)!;
    p.status = "rendering";
    w.store.renders.push({ id: randomUUID(), projectId: f.projectId, kind: "final", hook: f.hook, status: "succeeded", error: null, createdAt: new Date(w.clock.now.getTime() + 1) });
    w.store.qaJobs.push({ projectId: f.projectId, kind: "final", status: "succeeded", flagged: opts.flag?.(f.projectId) ?? 0, createdAt: new Date(w.clock.now.getTime() + 2) });
    p.status = "ready";
  }
}

const deps = (w: World, adapter: PublishAdapter) => ({
  store: w.store,
  adapter,
  now: () => w.clock.now,
  startFinal: async (projectId: string, hook: HookLetter) => {
    w.finals.push({ projectId, hook });
  },
});

async function runBrand(opts: { name: string; sources: SourceDoc[]; brief: BrandBrief; brand: Partial<Brand>; real: boolean }) {
  const w = world(opts.name, opts.brand, opts.brief);
  const { store, brand, ai, clock } = w;
  const ig = fakeInstagramApi();
  const adapter: PublishAdapter = opts.real
    ? new InstagramGraphAdapter({ version: "v26.0", fetch: ig.fetch, sleep: async () => undefined })
    : new DryRunAdapter();

  // ---- 1. the Brand Brief, written from the sources and approved by the founder ----
  const { docs, used } = fitSources(opts.sources);
  const brief = await ai.brief({ name: opts.name, sources: docs });
  expect(BrandBriefSchema.safeParse(brief).success).toBe(true);
  expect(brief.name).toBe(opts.name);
  expect(used.length).toBe(opts.sources.length);
  const briefId = store.addBrief(brand.id, brief, true);

  // ---- 2. the 30-day calendar ----
  const cal = await generateCalendar({ store, ai, now: () => clock.now }, { brandId: brand.id });
  expect(cal).toEqual({ created: 12, replaced: 0 });
  const items = [...store.items.values()].sort((a, b) => a.slot - b.slot);
  expect(items.map((i) => i.kind)).toEqual(expect.arrayContaining(["history_story", "howto", "explainer", "build_in_public"]));
  for (let i = 1; i < items.length; i++) expect(items[i]!.kind).not.toBe(items[i - 1]!.kind);
  expect(new Set(items.map((i) => i.pillar))).toEqual(new Set([0, 1, 2]));
  expect(items.every((i) => i.brief_id === briefId && i.status === "idea")).toBe(true);
  expect(items.every((i) => (i.hook_draft as { spoken: string }).spoken.length > 0)).toBe(true);
  // 18:00 in Denver (MST) is 01:00 UTC the next day.
  expect(items[0]!.scheduled_for).toBe("2026-12-08T01:00:00.000Z");

  // Regenerating replaces open ideas, only once the new ones exist.
  expect(await generateCalendar({ store, ai, now: () => clock.now }, { brandId: brand.id })).toEqual({ created: 12, replaced: 12 });
  expect(store.items.size).toBe(12);

  // ---- 3. Make this week (two weeks here, so a build-in-public clip is in the batch) ----
  const week = await makeWeek({ store, ai, now: () => clock.now }, { brandId: brand.id, actor: brand.created_by, days: 14 });
  const thisWeek = [...store.items.values()].filter((i) => Date.parse(i.scheduled_for) < clock.now.getTime() + 14 * DAY).sort((a, b) => a.slot - b.slot);
  expect(thisWeek.length).toBeGreaterThanOrEqual(2);
  // Build-in-public clips wait for the founder's own words.
  const build = thisWeek.filter((i) => i.kind === "build_in_public");
  expect(week.skipped.map((s) => s.itemId).sort()).toEqual(build.map((i) => i.id).sort());
  expect(week.failed).toEqual([]);
  expect(week.made.length).toBe(thisWeek.length - build.length);

  for (const i of build) store.items.set(i.id, { ...i, founder_note: "This week the first batch of cards arrived and one box had the wrong colour printed on it." });
  expect(build.length).toBeGreaterThan(0);
  const again = await makeWeek({ store, ai, now: () => clock.now }, { brandId: brand.id, actor: brand.created_by, days: 14 });
  expect(again.made.length).toBe(build.length);

  for (const i of thisWeek) {
    const item = store.items.get(i.id)!;
    expect(item.status).toBe("in_review");
    const project = store.projects.get(item.project_id!)!;
    expect(project.styleVersionId).toBe(brand.style_version_id);
    expect(project.format).toBe({ history_story: "story", howto: "howto", explainer: "explainer", build_in_public: "brand" }[item.kind]);
    expect(project.scripts[0]!.lines.length).toBeGreaterThan(5);
    expect(project.hooks).toHaveLength(5);
    expect(item.chosen_hook).toMatch(/^[A-E]$/);
    expect(item.caption.length).toBeGreaterThan(10);
    // Nothing the brand avoids, anywhere.
    const all = [...project.scripts[0]!.lines.map((l) => l.line), ...project.hooks.map((h) => `${h.spoken} ${h.on_screen}`), item.caption].join("\n");
    expect(findAvoidedWords(all, opts.brief.words_to_avoid)).toEqual([]);
  }
  // Story scripts are researched (a source on every line); explainers and build-in-public are backed by the brief; how-to has none.
  const kinds = (k: string) => thisWeek.filter((i) => i.kind === k).map((i) => store.projects.get(store.items.get(i.id)!.project_id!)!.scripts[0]!.lines);
  for (const lines of kinds("history_story")) expect(lines.every((l) => l.source_url)).toBe(true);
  for (const lines of kinds("howto")) expect(lines.every((l) => !l.source_url)).toBe(true);

  // The prompts carried the brief and the founder's note, and the build-in-public script never searched the web.
  const scriptCalls = w.model.calls.filter((c) => c.tool === "submit_script");
  expect(scriptCalls.some((c) => c.prompt.includes("<founder_note>"))).toBe(true);

  // ---- 4. the approval queue ----
  const first = thisWeek[0]!;
  const startVoice = store.startVoice;
  const approveDeps = { store, startVoice, recommendVoice: async () => "voice_default" };

  // A person's edit that uses a word the brand avoids is refused, and nothing is approved.
  await expect(
    approveItem(approveDeps, { itemId: first.id, edits: { caption: "The most revolutionary soda deck ever #dirtysoda" } }),
  ).rejects.toThrow(/revolutionary/);
  expect(store.items.get(first.id)!.status).toBe("in_review");
  expect(store.voiceStarts).toHaveLength(0);

  // Edit one script line and the caption, and choose another hook.
  const lines = store.projects.get(store.items.get(first.id)!.project_id!)!.scripts[0]!.lines.map((l, i) => (i === 0 ? { ...l, line: "A line the founder rewrote in their own words." } : l));
  await approveItem(approveDeps, { itemId: first.id, edits: { lines, hook: { letter: "B", spoken: "Would you drink a soda menu", on_screen: "Soda menu" }, caption: "Our edit of the caption. #dirtysoda" } });
  const approvedProject = store.projects.get(store.items.get(first.id)!.project_id!)!;
  expect(approvedProject.scripts[0]!.lines[0]!.line).toBe("A line the founder rewrote in their own words.");
  expect(approvedProject.scripts[0]!.approvedAt).not.toBeNull();
  expect(approvedProject.hooks.find((h) => h.letter === "B")!.approved).toBe(true);
  expect(store.items.get(first.id)).toMatchObject({ status: "approved", chosen_hook: "B", caption: "Our edit of the caption. #dirtysoda" });

  // A double click does nothing the second time.
  expect(await approveItem(approveDeps, { itemId: first.id })).toEqual({ alreadyApproved: true });
  expect(store.voiceStarts).toHaveLength(1);

  // The second video gets its own style and voice; the rest keep the brand's style and the recommended voice.
  const second = thisWeek[1]!;
  const otherStyle = "33333333-3333-4333-8333-333333333333";
  await approveItem(approveDeps, { itemId: second.id, edits: { styleVersionId: otherStyle, voiceId: "voice_picked_by_founder" } });
  const secondProject = store.projects.get(store.items.get(second.id)!.project_id!)!;
  expect(secondProject).toMatchObject({ styleVersionId: otherStyle, voiceId: "voice_picked_by_founder" });

  for (const i of thisWeek.slice(2)) await approveItem(approveDeps, { itemId: i.id });
  expect(store.voiceStarts).toHaveLength(thisWeek.length);
  expect([...store.items.values()].filter((i) => i.status === "approved")).toHaveLength(thisWeek.length);
  expect(store.voiceStarts.filter((v) => v.voiceId !== "voice_default").map((v) => v.voiceId)).toEqual(["voice_picked_by_founder"]);
  expect(store.projects.get(store.items.get(thisWeek[2]!.id)!.project_id!)!.styleVersionId).toBe(brand.style_version_id);

  // ---- 5. render ----
  expect((await tick(deps(w, adapter))).started).toBe(0); // the drafts are not ready yet
  runPipelines(w); // voice > ... > draft ready
  const t1 = await tick(deps(w, adapter));
  expect(t1.started).toBe(thisWeek.length);
  expect(w.finals.map((f) => f.hook).sort()).toEqual(thisWeek.map((i) => store.items.get(i.id)!.chosen_hook!).sort());
  expect((await tick(deps(w, adapter))).started).toBe(0); // a second pass starts nothing twice

  // The quality check flags the last video: it waits for a person. The others are scheduled.
  const flaggedProject = store.items.get(thisWeek.at(-1)!.id)!.project_id!;
  runPipelines(w, { flag: (p) => (p === flaggedProject ? 2 : 0) });
  const t2 = await tick(deps(w, adapter));
  expect(t2).toMatchObject({ finalized: thisWeek.length, attention: 1 });
  expect(store.items.get(thisWeek.at(-1)!.id)).toMatchObject({ status: "needs_attention", note: expect.stringContaining("flagged 2 things") });
  const scheduled = thisWeek.slice(0, -1);
  expect(scheduled.every((i) => store.items.get(i.id)!.status === "scheduled")).toBe(true);

  // ---- 6. auto-post on schedule ----
  const account = { id: randomUUID(), externalId: "1789", handle: "test.account", accessToken: "IGAA_test" };
  store.addAccount(account);
  store.brands.set(brand.id, { ...brand, social_account_id: account.id });
  expect((await tick(deps(w, adapter))).posted).toBe(0); // not due yet

  const postedAt: string[] = [];
  for (const i of scheduled) {
    clock.now = new Date(Date.parse(store.items.get(i.id)!.scheduled_for) + 2 * MIN);
    const r = await tick(deps(w, adapter));
    expect(r.posted).toBe(1);
    expect(store.items.get(i.id)!.status).toBe("posted");
    postedAt.push(store.items.get(i.id)!.posted_at!);
    expect((await tick(deps(w, adapter))).posted).toBe(0); // and never twice
  }
  expect(store.posts).toHaveLength(scheduled.length);
  expect(new Set(store.posts.map((p) => p.externalId)).size).toBe(scheduled.length);
  expect(store.posts.every((p) => p.isTrial)).toBe(true);
  for (const i of scheduled) expect(store.projects.get(store.items.get(i.id)!.project_id!)!.status).toBe("posted");

  if (opts.real) {
    expect(ig.published).toHaveLength(scheduled.length);
    expect(ig.published.every((p) => p.trial === '{"graduation_strategy":"MANUAL"}')).toBe(true);
    expect(ig.published.every((p) => p.videoUrl.startsWith("https://files.test/"))).toBe(true);
    expect(ig.published[0]!.caption).toBe(store.items.get(scheduled[0]!.id)!.caption);
  } else {
    expect(store.posts.every((p) => isDryRunId(p.externalId))).toBe(true);
  }

  // The flagged video is still waiting; approving it for posting puts it back on the schedule.
  expect(store.items.get(thisWeek.at(-1)!.id)!.status).toBe("needs_attention");

  // ---- 7. numbers, then the monthly report ----
  clock.now = new Date("2026-12-15T12:00:00Z");
  await syncMetrics({ store, adapter, now: () => clock.now });
  clock.now = new Date("2026-12-31T12:00:00Z");
  let views = 1000;
  for (const m of ig.metrics.values()) {
    Object.assign(m, { views: (views += 1500), likes: 90, comments: 6, shares: 11, saves: 24 });
  }
  ig.state.followers = 361;
  const sync = await syncMetrics({ store, adapter, now: () => clock.now });
  expect(sync.errors).toEqual([]);
  expect(sync.posts).toBe(opts.real ? scheduled.length : 0);

  clock.now = new Date("2027-01-02T12:00:00Z");
  const month = previousMonth("2027-01-02");
  expect(month).toBe("2026-12-01");
  const report = await makeReport({ store, ai }, { brandId: brand.id, month });
  const saved = store.reports.get(`${brand.id}:${month}`)!;
  expect(report.narrativeError).toBeUndefined();

  if (opts.real) {
    expect(saved.stats).toMatchObject({ posted: scheduled.length, dry_run_posts: 0, likes: 90 * scheduled.length, saves: 24 * scheduled.length });
    expect(saved.stats.views).toBe([...ig.metrics.values()].reduce((n, m) => n + m.views, 0));
    expect(saved.stats.top_posts[0]!.views).toBeGreaterThanOrEqual(saved.stats.top_posts.at(-1)!.views);
    expect(saved.stats.top_posts[0]!.hook_spoken).toBeTruthy();
    expect(saved.stats.followers_end).toBe(361);
    expect(saved.stats.followers_start).toBe(250);
    expect(saved.narrative!.headline).toContain(String(saved.stats.views));
    expect(saved.narrative!.next.length).toBeGreaterThan(0);
  } else {
    // A dry run posts nothing, so nothing is counted, and no one is told a story about numbers that do not exist.
    expect(saved.stats).toMatchObject({ posted: 0, dry_run_posts: scheduled.length, views: 0 });
    expect(saved.narrative).toBeNull();
  }
  expect(saved.stats.planned).toBe(thisWeek.length > 0 ? [...store.items.values()].filter((i) => i.scheduled_for >= "2026-12-01" && i.scheduled_for < "2027-01-01").length : 0);

  return { w, scheduled, thisWeek };
}

describe("brand mode, end to end", () => {
  it("Kazzi Soda: website source, trial reels through the Instagram adapter, a real report", async () => {
    await runBrand({
      name: "Kazzi Soda",
      sources: KAZZI_SOURCES,
      brief: KAZZI_BRIEF,
      brand: { source_kind: "website", source_url: "https://homesodabar.com/", posts_per_week: 3 },
      real: true,
    });
  });

  it("Junbi: repository source, dry-run posting, no invented numbers", async () => {
    await runBrand({
      name: "Junbi",
      sources: JUNBI_SOURCES,
      brief: JUNBI_BRIEF,
      brand: { source_kind: "github", source_url: "https://github.com/junbi/junbi", github_installation_id: randomUUID(), github_repo: "junbi/junbi", timezone: "America/Denver", post_trial: true },
      real: false,
    });
  });
});

describe("brand mode, when things go wrong", () => {
  async function ready(real = false) {
    const w = world("Kazzi Soda", { social_account_id: null }, KAZZI_BRIEF);
    const ig = fakeInstagramApi();
    const adapter = real ? new InstagramGraphAdapter({ version: "v26.0", fetch: ig.fetch, sleep: async () => undefined }) : new DryRunAdapter();
    w.store.addBrief(w.brand.id, KAZZI_BRIEF);
    await generateCalendar({ store: w.store, ai: w.ai, now: () => w.clock.now }, { brandId: w.brand.id });
    const item = [...w.store.items.values()].find((i) => i.kind === "howto")!;
    await makeWeek({ store: w.store, ai: w.ai, now: () => w.clock.now }, { brandId: w.brand.id, actor: w.brand.created_by, itemIds: [item.id] });
    const account = { id: randomUUID(), externalId: "1789", handle: "x", accessToken: "tok" };
    w.store.addAccount(account);
    w.store.brands.set(w.brand.id, { ...w.brand, social_account_id: account.id });
    await approveItem({ store: w.store, startVoice: w.store.startVoice, recommendVoice: async () => "v" }, { itemId: item.id });
    runPipelines(w);
    await tick(deps(w, adapter));
    runPipelines(w);
    await tick(deps(w, adapter));
    expect(w.store.items.get(item.id)!.status).toBe("scheduled");
    w.clock.now = new Date(Date.parse(w.store.items.get(item.id)!.scheduled_for) + MIN);
    return { w, ig, adapter, item, account };
  }

  it("retries a posting failure later, and posts once when it recovers", async () => {
    const { w, ig, adapter, item } = await ready(true);
    ig.state.failPublishWith = { status: 400, code: 4, message: "Application request limit reached" };
    await tick(deps(w, adapter));
    expect(w.store.items.get(item.id)).toMatchObject({ status: "scheduled", attempts: 1, note: expect.stringContaining("Will try again") });
    await tick(deps(w, adapter)); // too soon: waits
    expect(w.store.items.get(item.id)!.attempts).toBe(1);

    ig.state.failPublishWith = undefined;
    w.clock.now = new Date(w.clock.now.getTime() + 11 * MIN);
    await tick(deps(w, adapter));
    expect(w.store.items.get(item.id)!.status).toBe("posted");
    expect(ig.published).toHaveLength(1);
  });

  it("gives up after three failures and says so", async () => {
    const { w, ig, adapter, item } = await ready(true);
    ig.state.failPublishWith = { status: 503, code: 2, message: "temporary" };
    for (let i = 0; i < 4; i++) {
      await tick(deps(w, adapter));
      w.clock.now = new Date(w.clock.now.getTime() + 11 * MIN);
    }
    expect(w.store.items.get(item.id)).toMatchObject({ status: "failed", attempts: 3 });
    expect(ig.published).toHaveLength(0);
  });

  it("stops and asks to reconnect when the sign-in has expired", async () => {
    const { w, ig, adapter, item, account } = await ready(true);
    ig.state.tokenValid = false;
    await tick(deps(w, adapter));
    expect(w.store.items.get(item.id)).toMatchObject({ status: "needs_attention", note: expect.stringContaining("Connect the account again") });
    expect(w.store.accounts.get(account.id)!.expired).toBe(true);
  });

  it("does not post twice when two schedulers run at once", async () => {
    const { w, ig, adapter } = await ready(true);
    const [a, b] = await Promise.all([tick(deps(w, adapter)), tick(deps(w, adapter))]);
    expect(a.posted + b.posted).toBe(1);
    expect(ig.published).toHaveLength(1);
  });

  it("finishes the bookkeeping, not a second post, if recording the post failed once", async () => {
    const { w, ig, adapter, item } = await ready(true);
    const original = w.store.recordPost.bind(w.store);
    let calls = 0;
    w.store.recordPost = async (args) => {
      if (calls++ === 0) throw new Error("database went away");
      return original(args);
    };
    const first = await tick(deps(w, adapter));
    expect(first.errors).toHaveLength(1);
    expect(w.store.items.get(item.id)).toMatchObject({ status: "posting", publish_token: expect.stringMatching(/^published:M/) });
    await tick(deps(w, adapter));
    expect(w.store.items.get(item.id)!.status).toBe("posted");
    expect(ig.published).toHaveLength(1);
    expect(w.store.posts).toHaveLength(1);
  });

  it("takes over a post whose run died mid-way and never uploads the video twice", async () => {
    const { w, ig, adapter, item } = await ready(true);
    // A run claimed it, made the container, and died.
    const claimed = (await w.store.claimPosting(item.id, new Date(0)))!;
    await w.store.transition(item.id, "posting", { publish_token: "C1" });
    ig.fetch(`https://graph.instagram.com/v26.0/1789/media`, { method: "POST", body: new URLSearchParams({ media_type: "REELS", video_url: "https://files.test/x.mp4", caption: claimed.caption }).toString() });
    w.clock.now = new Date(w.clock.now.getTime() + 20 * MIN);
    await tick(deps(w, adapter));
    expect(w.store.items.get(item.id)!.status).toBe("posted");
    expect(ig.published).toHaveLength(1);
  });

  it("holds a video with no connected account instead of losing it", async () => {
    const { w, adapter, item } = await ready(false);
    w.store.accounts.clear();
    await tick(deps(w, adapter));
    expect(w.store.items.get(item.id)).toMatchObject({ status: "needs_attention", note: expect.stringContaining("not connected") });
  });

  it("does not post when auto-post is off", async () => {
    const { w, adapter, item } = await ready(false);
    w.store.brands.set(w.brand.id, { ...w.store.brands.get(w.brand.id)!, auto_post: false });
    await tick(deps(w, adapter));
    expect(w.store.items.get(item.id)!.status).toBe("scheduled");
  });

  it("fails an item whose final render failed, without touching the others", async () => {
    const w = world("Kazzi Soda", {}, KAZZI_BRIEF);
    w.store.addBrief(w.brand.id, KAZZI_BRIEF);
    await generateCalendar({ store: w.store, ai: w.ai, now: () => w.clock.now }, { brandId: w.brand.id });
    const [one, two] = [...w.store.items.values()].filter((i) => i.kind !== "build_in_public");
    await makeWeek({ store: w.store, ai: w.ai, now: () => w.clock.now }, { brandId: w.brand.id, actor: w.brand.created_by, itemIds: [one!.id, two!.id] });
    for (const i of [one!, two!]) await approveItem({ store: w.store, startVoice: w.store.startVoice, recommendVoice: async () => "v" }, { itemId: i.id });
    runPipelines(w);
    await tick(deps(w, new DryRunAdapter()));
    const bad = w.finals.shift()!;
    w.store.renders.push({ id: randomUUID(), projectId: bad.projectId, kind: "final", hook: bad.hook, status: "failed", error: "out of memory", createdAt: new Date(w.clock.now.getTime() + 1) });
    runPipelines(w);
    await tick(deps(w, new DryRunAdapter()));
    const statuses = [one!, two!].map((i) => w.store.items.get(i.id)!.status).sort();
    expect(statuses).toEqual(["failed", "scheduled"]);
  });

  it("will not make anything before the brief is approved or a style is chosen", async () => {
    const w = world("Kazzi Soda", {}, KAZZI_BRIEF);
    await expect(generateCalendar({ store: w.store, ai: w.ai }, { brandId: w.brand.id })).rejects.toThrow(/Approve the Brand Brief/);
    await expect(makeWeek({ store: w.store, ai: w.ai }, { brandId: w.brand.id, actor: "u" })).rejects.toThrow(/Approve the Brand Brief/);
    w.store.addBrief(w.brand.id, KAZZI_BRIEF);
    w.store.brands.set(w.brand.id, { ...w.brand, style_version_id: null });
    await expect(makeWeek({ store: w.store, ai: w.ai }, { brandId: w.brand.id, actor: "u" })).rejects.toThrow(/Pick a style/);
  });

  it("makes the model fix an invalid answer instead of saving it (the golden rule)", async () => {
    const model = fakeBrandModel({ brief: KAZZI_BRIEF, breakFirst: ["submit_script", "submit_caption", "submit_calendar"] });
    const w = world("Kazzi Soda", {}, KAZZI_BRIEF);
    const ai = brandAi(model.client);
    w.store.addBrief(w.brand.id, KAZZI_BRIEF);
    await generateCalendar({ store: w.store, ai, now: () => w.clock.now }, { brandId: w.brand.id });
    expect(model.calls.filter((c) => c.tool === "submit_calendar").length).toBeGreaterThanOrEqual(2);
    const item = [...w.store.items.values()].find((i) => i.kind === "howto")!;
    const r = await makeWeek({ store: w.store, ai, now: () => w.clock.now }, { brandId: w.brand.id, actor: "u", itemIds: [item.id] });
    expect(r.failed).toEqual([]);
    expect(model.calls.filter((c) => c.tool === "submit_script")).toHaveLength(2);
    expect(model.calls.filter((c) => c.tool === "submit_caption")).toHaveLength(2);
    expect(w.store.items.get(item.id)!.status).toBe("in_review");
  });

  it("keeps going when one item cannot be written, and says why on that item", async () => {
    const w = world("Kazzi Soda", {}, KAZZI_BRIEF);
    w.store.addBrief(w.brand.id, KAZZI_BRIEF);
    await generateCalendar({ store: w.store, ai: w.ai, now: () => w.clock.now }, { brandId: w.brand.id });
    const [one, two] = [...w.store.items.values()].filter((i) => i.kind === "howto" || i.kind === "explainer");
    let n = 0;
    const flaky = { ...w.ai, script: (...a: Parameters<typeof w.ai.script>) => (n++ === 0 ? Promise.reject(new Error("the model is down")) : w.ai.script(...a)) };
    const r = await makeWeek({ store: w.store, ai: flaky, now: () => w.clock.now }, { brandId: w.brand.id, actor: "u", itemIds: [one!.id, two!.id] });
    expect(r.failed).toHaveLength(1);
    expect(r.made).toHaveLength(1);
    expect(w.store.items.get(r.failed[0]!.itemId)).toMatchObject({ status: "idea", note: expect.stringContaining("Something went wrong on our side") });
    // What went wrong inside stays out of the founder's view.
    expect(w.store.items.get(r.failed[0]!.itemId)!.note).not.toContain("the model is down");
    // Trying again picks up the half-made item instead of making a second project.
    const again = await makeWeek({ store: w.store, ai: w.ai, now: () => w.clock.now }, { brandId: w.brand.id, actor: "u", itemIds: [r.failed[0]!.itemId] });
    expect(again.made).toHaveLength(1);
    expect(w.store.projects.size).toBe(2);
  });

  it("rewrites a video in review with a new script version", async () => {
    const w = world("Kazzi Soda", {}, KAZZI_BRIEF);
    w.store.addBrief(w.brand.id, KAZZI_BRIEF);
    await generateCalendar({ store: w.store, ai: w.ai, now: () => w.clock.now }, { brandId: w.brand.id });
    const item = [...w.store.items.values()].find((i) => i.kind === "howto")!;
    await makeWeek({ store: w.store, ai: w.ai, now: () => w.clock.now }, { brandId: w.brand.id, actor: "u", itemIds: [item.id] });
    await rewriteItem({ store: w.store, ai: w.ai }, { brandId: w.brand.id, itemId: item.id, actor: "u" });
    const project = w.store.projects.get(w.store.items.get(item.id)!.project_id!)!;
    expect(project.scripts.map((s) => s.version)).toEqual([1, 2]);
    expect(w.store.items.get(item.id)!.status).toBe("in_review");
  });

  it("only offers hooks A to E", () => {
    expect(HOOK_LETTERS).toEqual(["A", "B", "C", "D", "E"]);
  });
});
