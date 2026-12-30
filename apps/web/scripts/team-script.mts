// LOCAL TESTING ONLY. Takes ONE CLIENT from its approved brief to scripts you can read, the way the app does it: the
// research team in Atonom looks things up, Claude comes up with ideas, writes three versions, and checks the facts of
// the recommended one. The models, the web and Atonom are real. Storage is in memory, so your database is not
// touched, no video is made and nothing is posted. Prints what each step cost and how long it took.
//
//   pnpm team:script --client <brand id>                      complaints, ideas, and scripts for the first two
//   pnpm team:script --client <brand id> --no-finds           without looking for complaints first
//   pnpm team:script --client <brand id> --write all          scripts for every idea ("none" for the ideas only)
//   pnpm team:script --client <brand id> --kinds history_story   scripts for ideas of these kinds only
//   pnpm team:script --brief client.json                      a brief from a file
//   pnpm team:script --client <brand id> --purpose spec_ad    ideas and scripts for one purpose
//   pnpm team:script --setup                                  put our people in Atonom as written in employees.ts
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { createAnthropicClient, setUpTeam, type ModelClient } from "@lore/ai";
import { addIdeas, approveIdea, brandAi, collectFinds, writeScripts } from "@lore/brand";
import { MemoryBrandStore } from "@lore/brand/testing";
import { BrandBriefSchema, CONTENT_KIND_LABELS, IdeasRequestSchema, notesOf, TeamWorkSchema, type Brand, type BrandBrief, type BrandItem } from "@lore/shared";
import { getAtonomEnv } from "@lore/shared/env";
import { research, serviceDb } from "../trigger/brand/deps";

const USAGE = "Usage: (--client <brand id> | --brief client.json) [--no-finds] [--write 2|all|none] [--kinds howto,history_story] [--purpose spec_ad] [--out result.json], or --setup";
const DEFAULT_SCRIPTS = "2";

const { values } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== "--"), // pnpm passes its own `--` along
  options: {
    client: { type: "string" },
    brief: { type: "string" },
    "no-finds": { type: "boolean", default: false },
    write: { type: "string", default: DEFAULT_SCRIPTS },
    kinds: { type: "string" },
    purpose: { type: "string" },
    out: { type: "string" },
    setup: { type: "boolean", default: false },
  },
});

/** Dollars per million tokens: in, out, written to the cache, read from it. */
const PRICES: Record<string, readonly [number, number, number, number]> = { opus: [4, 20, 5, 0.2], sonnet: [2, 10, 2.5, 0.1] };

/** Counts what every answer costs. */
function metered(client: ModelClient) {
  let dollars = 0;
  const counted: ModelClient = {
    messages: {
      create: async (params) => {
        const answer = await client.messages.create(params);
        const [input, output, write, read] = PRICES[params.model.includes("sonnet") ? "sonnet" : "opus"]!;
        const { usage: u } = answer;
        dollars += (u.input_tokens * input + u.output_tokens * output + (u.cache_creation_input_tokens ?? 0) * write + (u.cache_read_input_tokens ?? 0) * read) / 1e6;
        return answer;
      },
    },
  };
  const step = async <T,>(name: string, work: () => Promise<T>): Promise<T> => {
    const [before, started] = [dollars, Date.now()];
    try {
      return await work();
    } finally {
      console.log(`\n[${name}: $${(dollars - before).toFixed(3)} for Claude, ${Math.round((Date.now() - started) / 1000)} s]`);
    }
  };
  return { counted, step };
}

async function loadClient(): Promise<{ name: string; brief: BrandBrief }> {
  if (values.brief) {
    const brief = BrandBriefSchema.parse(JSON.parse(readFileSync(values.brief, "utf8")));
    return { name: brief.name, brief };
  }
  const { data, error } = await serviceDb().from("brand_briefs").select("body").eq("brand_id", values.client!).eq("status", "approved").order("version", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error(`Could not load the brief: ${error.message}`);
  if (!data) throw new Error("This client has no approved brief yet.");
  const brief = BrandBriefSchema.parse(data.body);
  return { name: brief.name, brief };
}

function inMemory(name: string, brief: BrandBrief) {
  const store = new MemoryBrandStore();
  const at = new Date().toISOString();
  const brand: Brand = {
    id: randomUUID(), workspace_id: randomUUID(), created_by: randomUUID(), name, source_kind: "website", source_url: "https://client.test", github_installation_id: null, github_repo: null,
    style_version_id: randomUUID(), voice_id: null, post_time: "18:00", timezone: "Europe/Berlin", post_trial: true, past_results: null, created_at: at, updated_at: at,
  };
  store.addBrand(brand);
  store.addBrief(brand.id, brief, true);
  return { store, brand };
}

function printIdea(i: BrandItem): void {
  const { plan, look_up: lookUp, sources } = notesOf(i);
  console.log(`\n- ${CONTENT_KIND_LABELS[i.kind]}: ${i.title}\n  ${i.idea}\n  (plan, not shown: ${plan})`);
  if (lookUp) console.log(`  (to look up: ${lookUp})`);
  sources.forEach((s) => console.log(`  Story: ${s.title}  [${s.url}]`));
}

/** The ideas to write, as somebody would approve them. The founder's own stories need a note nobody has here. */
function chosen(items: readonly BrandItem[]): BrandItem[] {
  if (values.write === "none") return [];
  const kinds = values.kinds?.split(",");
  const fitting = items.filter((i) => i.kind !== "build_in_public" && (!kinds || kinds.includes(i.kind)));
  return values.write === "all" ? fitting : fitting.slice(0, Number(values.write));
}

async function runClient(): Promise<void> {
  const { name, brief } = await loadClient();
  const { store, brand } = inMemory(name, brief);
  const { counted, step } = metered(createAnthropicClient());
  const ai = brandAi(counted);
  const log = (m: string, d?: unknown) => console.log(`  ! ${m}`, d ?? "");

  if (!values["no-finds"]) await step("Complaints", () => collectFinds({ store, finds: store, team: research.team }, brand.id)).catch((e: unknown) => log("no complaints", String(e)));
  const heard = await store.listFinds(brand.id, new Date());
  heard.forEach((f) => console.log(`- ${f.about} "${f.quote}"`));

  await step("Ideas", () => addIdeas({ store, finds: store, ai, ...research, log }, { brandId: brand.id, ...(values.purpose ? { request: IdeasRequestSchema.parse({ purpose: values.purpose }) } : {}) }));
  const items = [...store.items.values()];
  items.forEach(printIdea);

  const picked = chosen(items);
  if (picked.length === 0) return;
  for (const i of picked) await approveIdea(store, i.id);
  const { basis, failed } = await step(`Scripts for ${picked.length}`, () => writeScripts({ store, ai, ...research, log }, { brandId: brand.id, actor: brand.created_by }));
  failed.forEach((f) => log(`${store.items.get(f.itemId)?.title}: ${f.error}`));

  const checks = [];
  for (const item of picked) {
    const versions = TeamWorkSchema.parse({ basis }).basis[item.id]?.versions ?? [];
    console.log(`\n\n=== ${item.title} (${CONTENT_KIND_LABELS[item.kind]}) ===`);
    for (const v of versions) {
      console.log(`\n${v.name}${v.recommended ? `  (RECOMMENDED: ${v.recommended})` : ""}`);
      v.hooks.forEach((h) => console.log(`  Hook ${h.letter}: ${h.spoken}  (on screen: ${h.on_screen})`));
      v.lines.forEach((l) => console.log(`  ${l.line}${l.source_url ? `  [${l.source_url}]` : ""}`));
    }
    const [first] = versions;
    if (!first) continue;
    const found = await step("Fact check", () => ai.check({ brief, hook: { spoken: first.hooks[0]!.spoken, on_screen: "" }, lines: first.lines }, { readPage: research.readPage }));
    found.changes.forEach((c) => console.log(`  ${c.item}: ${c.before}\n    now: ${c.after}\n    why: ${c.why}`));
    if (found.warning) console.log(`  Warning: ${found.warning}`);
    if (found.changes.length === 0 && !found.warning) console.log("  Nothing wrong.");
    checks.push({ title: item.title, ...found });
  }
  if (values.out) writeFileSync(values.out, `${JSON.stringify({ items: picked, basis, checks }, null, 2)}\n`);
}

try {
  if (values.setup) {
    const names = await setUpTeam({ apiKey: getAtonomEnv().ATONOM_API_KEY });
    console.log(`In Atonom now: ${names.join(", ")}`);
  } else {
    if (Boolean(values.client) === Boolean(values.brief) || !/^(all|none|\d+)$/.test(values.write)) throw new Error(USAGE);
    await runClient();
  }
} catch (e: unknown) {
  console.error(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
}
