// LOCAL TESTING ONLY. A sample business for the dev test user, so every brand screen has something real to show:
// an approved Brand Brief, a calendar from three weeks ago to five weeks ahead (posted, scheduled, waiting for
// approval, stopped, ideas, one dropped), two videos in the approval queue with scripts and five hooks each, and last
// month's report. Used by dev-seed.mts.
//
// It is rebuilt on every run so its dates stay relative to today. Everything is named "Sample · …" and removed by
// `pnpm dev:seed --remove`. The numbers are made up.
import type { SupabaseClient } from "@supabase/supabase-js";
import { BrandBriefSchema, ReportNarrativeSchema, ReportStatsSchema, type ContentKind } from "@lore/shared";

const NAME = "Sample · Cramcast";
const PROJECT_PREFIX = "Sample · Cramcast · ";
const DAY = 86_400_000;
const POST_HOUR_UTC = 18; // Europe/London in winter
const POST_WEEKDAYS = [1, 3, 5]; // Mon, Wed, Fri

const BRIEF = BrandBriefSchema.parse({
  name: "Cramcast",
  what_it_is: "A study app that turns your lecture notes and PDFs into short podcasts you can listen to on the way to class.",
  who_its_for: "University students cramming for exams who would rather listen than reread.",
  surprising_angle: "Rereading feels like studying but barely works; hearing it explained back to you is closer to how memory sticks.",
  pillars: [
    { name: "How memory works", description: "The science of forgetting and recall, told as short stories with one takeaway each." },
    { name: "Study smarter", description: "Practical how-tos: turning a lecture into a pod, spacing reviews, studying on the move." },
    { name: "Building Cramcast", description: "What we shipped this week, what broke, and what students told us." },
  ],
  tone: "Warm, quick and a little dry. Talks like a friend a year ahead of you, never like a textbook.",
  words_to_avoid: ["revolutionary", "game-changing", "hack", "guaranteed"],
  claims_to_avoid: ["Promising better grades or exam results", "Saying Cramcast replaces lectures or reading"],
  facts: [
    { fact: "Cramcast turns a PDF or notes into a podcast of five to fifteen minutes.", source: null },
    { fact: "Episodes download for offline listening.", source: null },
    { fact: "Students can ask for a quiz at the end of any episode.", source: null },
  ],
});

type Idea = { kind: ContentKind; pillar: number; title: string; idea: string; spoken: string; on_screen: string };

const IDEAS: Idea[] = [
  { kind: "history_story", pillar: 0, title: "The man who forgot on purpose", idea: "Ebbinghaus memorised nonsense syllables for years to measure forgetting. What he found still shapes how we should study.", spoken: "One man spent years forgetting on purpose.", on_screen: "FORGETTING ON PURPOSE" },
  { kind: "howto", pillar: 1, title: "Turn a lecture into a 5-minute pod", idea: "Upload the slides, pick a length, listen on the bus. Show the three taps from PDF to episode.", spoken: "Your lecture, but five minutes, on the bus.", on_screen: "LECTURE → 5 MIN" },
  { kind: "explainer", pillar: 1, title: "What Cramcast does with your PDF", idea: "Walk through what happens to a 40-page PDF: the outline, the script, the voice, the quiz at the end.", spoken: "Here's what happens to your forty-page PDF.", on_screen: "40 PAGES IN" },
  { kind: "build_in_public", pillar: 2, title: "We shipped offline mode", idea: "Episodes now download for the Tube. What it took, and the bug that ate a week.", spoken: "We shipped the feature you asked for most.", on_screen: "OFFLINE MODE" },
  { kind: "history_story", pillar: 0, title: "The forgetting curve, explained", idea: "Why you forget most of a lecture within a day, and the one habit that flattens the curve.", spoken: "You've already forgotten most of today's lecture.", on_screen: "70% GONE BY TOMORROW" },
  { kind: "howto", pillar: 1, title: "Study on the bus", idea: "A twenty-minute commute is two episodes and a quiz. How to set up a week of commute studying.", spoken: "Your commute is two study sessions.", on_screen: "20 MIN = 2 EPISODES" },
  { kind: "explainer", pillar: 0, title: "Why rereading doesn't work", idea: "Rereading feels productive because it's familiar. Recall is what builds memory; here's the difference.", spoken: "Rereading your notes is mostly a feeling.", on_screen: "FAMILIAR ≠ LEARNED" },
  { kind: "build_in_public", pillar: 2, title: "A student told us we were wrong", idea: "A medic said our quizzes were too easy. What we changed, and what the next version looks like.", spoken: "A medical student told us we got it wrong.", on_screen: "WE GOT IT WRONG" },
  { kind: "history_story", pillar: 0, title: "The memory palace is 2,500 years old", idea: "Simonides, a collapsed banquet hall and the oldest memory trick in the book.", spoken: "A roof fell in, and a memory trick was born.", on_screen: "500 BC" },
  { kind: "howto", pillar: 1, title: "Spaced reviews in ten minutes a day", idea: "Set Cramcast to resurface each episode at 1, 3 and 7 days. Show the schedule in the app.", spoken: "Ten minutes a day beats a night of cramming.", on_screen: "1 · 3 · 7 DAYS" },
];

const SCRIPTS: Record<string, string[]> = {
  "Turn a lecture into a 5-minute pod": [
    "You have forty slides and a twenty minute bus ride.",
    "Drop the slides into Cramcast and pick five minutes.",
    "It writes the episode like a friend explaining it back to you.",
    "Then it reads it to you, with a three question quiz at the end.",
    "By the time the bus stops, you've heard the whole lecture once more.",
  ],
  "What Cramcast does with your PDF": [
    "Here's what happens to a forty page PDF.",
    "First Cramcast finds the outline: the five ideas the lecture keeps coming back to.",
    "Then it writes a script that explains each one in plain words.",
    "A voice reads it, and it downloads, so it works offline.",
    "At the end you can ask for a quiz on what you just heard.",
  ],
};

const HOOKS = (spoken: string, on_screen: string) => [
  { letter: "A", formula: "Big claim", spoken, on_screen, score: 86 },
  { letter: "B", formula: "Curiosity question", spoken: "What if your notes could talk back?", on_screen: "NOTES THAT TALK", score: 78 },
  { letter: "C", formula: "Contradiction", spoken: "The best study session I had was on a bus.", on_screen: "STUDYING ON A BUS", score: 74 },
  { letter: "D", formula: "Insider secret", spoken: "Top students don't reread. They listen.", on_screen: "THEY LISTEN", score: 71 },
  { letter: "E", formula: "Direct address", spoken: "If you have an exam next week, watch this.", on_screen: "EXAM NEXT WEEK?", score: 69 },
];

const FORMAT: Record<ContentKind, string> = { history_story: "story", howto: "howto", explainer: "explainer", build_in_public: "brand" };

/** Mon/Wed/Fri at the post time, from three weeks ago to five weeks ahead. */
function slots(now: number): Date[] {
  const start = new Date(now - 21 * DAY);
  start.setUTCHours(POST_HOUR_UTC, 0, 0, 0);
  return Array.from({ length: 56 }, (_, i) => new Date(start.getTime() + i * DAY)).filter((d) => POST_WEEKDAYS.includes(d.getUTCDay()));
}

function check<T>(r: { data: T; error: { message: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
}

export async function removeBrand(db: SupabaseClient, userId?: string): Promise<void> {
  let q = db.from("brands").select("id").eq("name", NAME);
  if (userId) q = q.eq("created_by", userId);
  const brands = check(await q, "list sample brands") ?? [];
  for (const b of brands) {
    // Items point at the brief with ON DELETE RESTRICT, so they go first.
    check(await db.from("brand_items").delete().eq("brand_id", b.id), "delete sample items");
    check(await db.from("brands").delete().eq("id", b.id), "delete sample brand");
  }
  check(await db.from("projects").delete().like("title", `${PROJECT_PREFIX}%`), "delete sample brand projects");
}

export async function seedBrand(db: SupabaseClient, userId: string): Promise<string> {
  await removeBrand(db, userId);
  const now = Date.now();

  const ws = check(await db.from("workspaces").select("id").eq("created_by", userId).limit(1).single(), "workspace");
  const style = check(await db.from("styles").select("id").eq("slug", "lantern-pro").single(), "lantern-pro style");
  const version = check(await db.from("style_versions").select("id").eq("style_id", style.id).order("version", { ascending: false }).limit(1).single(), "lantern-pro version");

  const brand = check(
    await db
      .from("brands")
      .insert({ workspace_id: ws.id, created_by: userId, name: NAME, source_kind: "website", source_url: "https://cramcast.example", style_version_id: version.id, posts_per_week: 3, post_time: "18:00", timezone: "Europe/London", auto_post: false })
      .select("id")
      .single(),
    "insert brand",
  );

  const brief = check(
    await db
      .from("brand_briefs")
      .insert({ brand_id: brand.id, version: 1, body: BRIEF, sources: [{ url: "https://cramcast.example" }], status: "approved", approved_by: userId, approved_at: new Date(now - 30 * DAY).toISOString() })
      .select("id")
      .single(),
    "insert brief",
  );

  // Past slots are posted; the first two ahead wait for approval; the next is scheduled; one stopped; then ideas.
  const dates = slots(now);
  const firstAhead = dates.findIndex((d) => d.getTime() > now);
  const reviewTitles = ["Turn a lecture into a 5-minute pod", "What Cramcast does with your PDF"];
  const others = IDEAS.filter((x) => !reviewTitles.includes(x.title));
  let next = 0;
  const rows = dates.map((d, i) => {
    const ahead = i - firstAhead;
    const idea = ahead === 0 || ahead === 1 ? IDEAS[0]! : others[next++ % others.length]!;
    const status =
      ahead < 0 ? (ahead === -1 ? "needs_attention" : "posted") : ahead <= 1 ? "in_review" : ahead === 2 ? "scheduled" : ahead === 7 ? "skipped" : "idea";
    const reviewTitle = ahead === 0 || ahead === 1 ? reviewTitles[ahead]! : null;
    const it = reviewTitle ? IDEAS.find((x) => x.title === reviewTitle)! : idea;
    return {
      brand_id: brand.id,
      brief_id: brief.id,
      slot: i,
      scheduled_for: d.toISOString(),
      kind: it.kind,
      pillar: it.pillar,
      title: it.title,
      idea: it.idea,
      hook_draft: { spoken: it.spoken, on_screen: it.on_screen },
      length_s: 40,
      status,
      hook_spoken: status === "posted" || status === "scheduled" ? it.spoken : null,
      hook_formula: status === "posted" || status === "scheduled" ? "Big claim" : null,
      chosen_hook: status === "posted" || status === "scheduled" ? "A" : null,
      caption: status === "idea" || status === "skipped" ? "" : `${it.title}. Made with Cramcast.`,
      note: status === "needs_attention" ? "The quality check flagged a word on screen that your brief avoids. Look at it before it posts." : null,
      posted_at: status === "posted" ? d.toISOString() : null,
    };
  });
  const items = check(await db.from("brand_items").insert(rows).select("id, title, kind, pillar, status, scheduled_for, hook_spoken"), "insert items") ?? [];

  // The two in review get a project with a script and five hooks, the way "Make this week" leaves them.
  for (const item of items.filter((i) => i.status === "in_review")) {
    const idea = IDEAS.find((x) => x.title === item.title)!;
    const project = check(
      await db.from("projects").insert({ workspace_id: ws.id, created_by: userId, title: `${PROJECT_PREFIX}${item.title}`, format: FORMAT[idea.kind as ContentKind], length_s: 40, status: "scripting", idea: idea.idea, style_version_id: version.id }).select("id").single(),
      "insert review project",
    );
    check(await db.from("scripts").insert({ project_id: project.id, version: 1, body: (SCRIPTS[item.title] ?? [idea.idea]).map((line) => ({ line })) }), "insert script");
    check(await db.from("hooks").insert(HOOKS(idea.spoken, idea.on_screen).map((h) => ({ project_id: project.id, ...h }))), "insert hooks");
    check(await db.from("brand_items").update({ project_id: project.id, chosen_hook: "A" }).eq("id", item.id), "link project");
  }

  // Last month's report.
  const today = new Date(now);
  const period = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1)).toISOString().slice(0, 10);
  const posted = items.filter((i) => i.status === "posted");
  const views = [4210, 2980, 2410, 1730, 1120, 860, 640];
  const top = posted.slice(0, 5).map((p, i) => ({
    item_id: p.id, title: p.title, kind: p.kind, pillar: p.pillar, hook_spoken: p.hook_spoken, hook_formula: "Big claim", posted_at: p.scheduled_for,
    views: views[i] ?? 500, likes: Math.round((views[i] ?? 500) * 0.06), shares: Math.round((views[i] ?? 500) * 0.01), saves: Math.round((views[i] ?? 500) * 0.03), comments: 4 + i,
  }));
  const stats = ReportStatsSchema.parse({
    period, planned: 13, posted: 11, dry_run_posts: 0, views: 18_940, likes: 1_120, shares: 214, saves: 590, comments: 88, followers_start: 412, followers_end: 655,
    top_posts: top, worst_posts: [],
    by_kind: [
      { key: "history_story", posts: 3, views: 8_100, avg_views: 2_700 },
      { key: "howto", posts: 3, views: 5_040, avg_views: 1_680 },
      { key: "explainer", posts: 3, views: 3_600, avg_views: 1_200 },
      { key: "build_in_public", posts: 2, views: 2_200, avg_views: 1_100 },
    ],
    by_pillar: [],
    by_hook_formula: [
      { key: "Contradiction", posts: 3, views: 8_400, avg_views: 2_800 },
      { key: "Big claim", posts: 4, views: 6_800, avg_views: 1_700 },
      { key: "Curiosity question", posts: 4, views: 3_740, avg_views: 935 },
    ],
  });
  const narrative = ReportNarrativeSchema.parse({
    headline: "Stories about how memory works pulled more than twice the views of product explainers.",
    what_worked: ["History stories with a number on screen in the first second held people longest.", "Posting at 18:00 on weekdays caught students on the way home."],
    what_didnt: ["Product explainers lost most viewers in the first three seconds."],
    hook_lessons: ["Contradiction hooks (\"you've already forgotten…\") did best: they make a claim the viewer wants to check."],
    next: [
      { kind: "history_story", pillar: 0, idea: "The exam that invented the all-nighter, and why it never worked.", hook_angle: "Contradiction about cramming" },
      { kind: "howto", pillar: 1, idea: "Turn tonight's reading into tomorrow morning's walk, step by step.", hook_angle: "Your walk is a study session" },
    ],
  });
  check(await db.from("brand_reports").insert({ brand_id: brand.id, period, stats, narrative }), "insert report");

  return brand.id;
}
