// LOCAL TESTING ONLY. Brand mode on your own products, with the REAL model and the REAL website/files, and nothing
// else real: storage is in memory, so your database is not touched, no video is rendered and nothing is posted.
// What it shows you: the brief, a batch of video ideas, scripts and hooks for the first few, the way a founder
// would see them. Check them for anything untrue or off-brand before you invite anyone.
//
//   pnpm dogfood:brand -- --name "Kazzi Soda" --url https://example.com                       (the brief only: a web search for what people say, then the brief)
//   pnpm dogfood:brand -- --name "Junbi" --file ../../../junbi/README.md --file docs.md --stage ideas
//   pnpm dogfood:brand -- --name "Junbi" --file README.md --stage scripts --note "I fixed the sync bug that lost cards."
//
// Stages are cumulative and cost more as they go: brief (2 calls, the first searches the web) < ideas (2) < scripts (2 per video, plus
// Atonom for videos about something real). The result is written to /tmp as markdown, and printed.
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";
import {
  addIdeas,
  approveIdea,
  brandAi,
  fitSources,
  generateVideo,
  makeBrief,
  readWebsite,
  writeScripts,
} from "@lore/brand";
import { MemoryBrandStore } from "@lore/brand/testing";
import { research } from "../trigger/brand/deps";
import { CONTENT_KIND_LABELS, notesOf, type Brand, type SourceDoc } from "@lore/shared";

const { values } = parseArgs({
  options: {
    name: { type: "string" },
    url: { type: "string" },
    file: { type: "string", multiple: true },
    stage: { type: "string", default: "brief" },
    note: { type: "string", multiple: true },
    zone: { type: "string", default: "Europe/Berlin" },
  },
});

const STAGES = ["brief", "ideas", "scripts"] as const;
const stage = STAGES.indexOf(values.stage as (typeof STAGES)[number]);
if (!values.name || stage < 0 || (!values.url && !values.file?.length)) {
  console.error('Usage: --name "Brand" (--url https://… | --file README.md [--file …]) [--stage brief|ideas|scripts] [--note "what happened this week"]');
  process.exit(1);
}
if (!process.env.ANTHROPIC_API_KEY) {
  console.error("ANTHROPIC_API_KEY is not set. Run this through the dogfood:brand script, which loads .env.local.");
  process.exit(1);
}

const out: string[] = [];
const say = (line = "") => (console.log(line), out.push(line));

const store = new MemoryBrandStore();
const now = () => new Date();
const brand: Brand = {
  id: randomUUID(), workspace_id: randomUUID(), created_by: randomUUID(), name: values.name,
  source_kind: values.url ? "website" : "github", source_url: values.url ?? "https://github.com/local/files", github_installation_id: null, github_repo: null,
  style_version_id: randomUUID(), voice_id: null, post_time: "18:00", timezone: values.zone!, post_trial: true,
  past_results: null, created_at: now().toISOString(), updated_at: now().toISOString(),
};
store.addBrand(brand);
store.styles.set(brand.style_version_id!, { slug: "default", guide: undefined }); // real runs use the style the founder picked
const ai = brandAi();

// ---- 1. the brief ----
const files: SourceDoc[] = (values.file ?? []).map((path) => {
  const text = readFileSync(path, "utf8");
  return { kind: /readme/i.test(basename(path)) ? "readme" : "doc", url: `https://local.test/${encodeURIComponent(basename(path))}`, title: basename(path), chars: text.length, text };
});
say(`# ${brand.name}: brand mode dogfood`);
say();
const started = await makeBrief(
  { store, ai, readSources: async () => (files.length ? fitSources(files).docs : readWebsite(values.url!).then((r) => r.docs)) },
  { brandId: brand.id },
);
const brief = store.briefs.at(-1)!.body;
say(`## Brand Brief (draft ${started.version}, from ${started.sources} source${started.sources === 1 ? "" : "s"})`);
say();
say(`- **What it is:** ${brief.what_it_is}`);
say(`- **Who it is for:** ${brief.who_its_for}`);
say(`- **When people reach for it:**`);
brief.jobs.forEach((j, i) => {
  say(`  ${i + 1}. **${j.moment}**${j.evidence === "inferred" ? " _(our guess)_" : j.evidence === "research" ? " _(people say this)_" : ""}`);
  say(`     - Trying to: ${j.job}`);
  say(`     - Without it: ${j.struggle}`);
  say(`     - Today: ${j.instead}`);
  say(`     - With it: ${j.fix}`);
});
say(`- **Words the audience uses:** ${brief.audience_words.join(", ")}`);
say(`- **What people say (${started.heard} found${started.researchError ? `; research failed: ${started.researchError}` : ""}):**`);
brief.heard.forEach((q) => say(`  - "${q.quote}" (${q.situation}, ${q.where}: ${q.url})`));
say(`- **The surprising angle:** ${brief.surprising_angle}`);
brief.pillars.forEach((p, i) => say(`- **Pillar ${i + 1}, ${p.name}:** ${p.description}`));
say(`- **Tone:** ${brief.tone}`);
say(`- **Claims we must not make:**`);
brief.claims_to_avoid.forEach((c) => say(`  - ${c}`));
say(`- **Facts a video may state:**`);
brief.facts.forEach((f) => say(`  - ${f.fact}${f.source ? ` (${f.source})` : ""}`));
store.briefs.at(-1)!.approved = true; // you would read it first; here the point is to see what comes after

// ---- 2. the ideas ----
if (stage >= 1) {
  const ideas = await addIdeas({ store, finds: store, ai, ...research, log: (m, d) => console.error(m, d ?? "") }, { brandId: brand.id });
  say();
  say(`## Video ideas (${ideas.created})`);
  say();
  for (const i of [...store.items.values()].sort((a, b) => a.slot - b.slot)) {
    const { plan, sources } = notesOf(i);
    say(`- ${CONTENT_KIND_LABELS[i.kind]} · pillar ${i.pillar + 1} · ${i.title}`);
    say(`  - ${i.idea}`);
    say(`  - Plan (not shown to the founder): ${plan}`);
    sources.forEach((s) => say(`  - Story: ${s.title} [${s.url}]`));
  }
}

// ---- 3. the first scripts ----
const TO_WRITE = 3;
if (stage >= 2) {
  const notes = values.note ?? [];
  let n = 0;
  for (const i of store.items.values()) if (i.kind === "build_in_public" && notes[n]) i.founder_note = notes[n++]!;
  const wanted = [...store.items.values()].filter((i) => i.kind !== "build_in_public" || i.founder_note).slice(0, TO_WRITE);
  for (const i of wanted) await approveIdea(store, i.id);
  const written = await writeScripts({ store, ai, ...research, now, log: (m, d) => console.error(m, d ?? "") }, { brandId: brand.id, actor: brand.created_by });
  say();
  say(`## Scripts written (${written.made.length}), failed (${written.failed.length})`);
  for (const f of written.failed) say(`- Failed: ${store.items.get(f.itemId)?.title}: ${f.error}`);
  for (const id of written.made) {
    const item = store.items.get(id)!;
    const project = store.projects.get(item.project_id!)!;
    const script = project.scripts.at(-1)!.lines;
    const words = script.map((l) => l.line).join(" ").split(/\s+/).length;
    say();
    say(`### ${item.title} (${CONTENT_KIND_LABELS[item.kind]}, ${words} words)`);
    say();
    say("**Script**");
    script.forEach((l, k) => say(`${k + 1}. ${l.line}${l.source_url ? `  [${l.source_url}]` : ""}`));
    say();
    say("**Hooks**");
    project.hooks.forEach((h) => say(`- ${h.letter} (${h.formula}): "${h.spoken}" / on screen: ${h.on_screen}`));
    say();
    await generateVideo({ store, startVoice: async () => {}, recommendVoice: async () => "voice", check: (i) => ai.check(i, { readPage: research.readPage }) }, { itemId: id })
      .then(({ review }) => review?.changes.forEach((c) => say(`- Fact check, ${c.item}: "${c.before}" is now "${c.after}". ${c.why}`)))
      .catch((e: Error) => say(`Generate check: ${e.message}`));
  }
}

const file = `/tmp/brand-dogfood-${brand.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
writeFileSync(file, out.join("\n"));
console.error(`\nWritten to ${file}`);
