import { createAnthropicClient } from "@lore/ai";
import { approveIdea, brandAi, brandStores, runBrandJob } from "@lore/brand";
import { notesOf, TeamWorkSchema } from "@lore/shared";
import { writeFileSync } from "node:fs";
import { jobDeps, serviceDb } from "../trigger/brand/deps";
const B = "a83079ea-5f24-4e1d-b4ab-680fe66b716f", db = serviceDb();
let cost = 0; let calls = 0; const real = createAnthropicClient();
const client = { messages: { create: async (p: any) => { const a = await real.messages.create(p); calls++; const s = p.model.includes("sonnet") ? 0.5 : 1; const u = a.usage;
  cost += s * (u.input_tokens * 4 + u.output_tokens * 20 + (u.cache_creation_input_tokens ?? 0) * 5 + (u.cache_read_input_tokens ?? 0) * 0.2) / 1e6; return a; } } };
const base = jobDeps(db, (m, d) => console.log("  !", m, JSON.stringify(d ?? "").slice(0, 300)));
const ai = brandAi(client as any); const deps = { ...base, ideas: { ...base.ideas, ai }, scripts: { ...base.scripts, ai } };
const owner = (await db.from("brands").select("created_by").eq("id", B).single()).data!.created_by;
async function job(kind: "calendar" | "week") {
  const { data, error } = await db.from("brand_jobs").insert({ brand_id: B, kind, payload: {}, created_by: owner }).select("id").single(); if (error) throw error;
  const [c, n, t] = [cost, calls, Date.now()]; const r = await runBrandJob(deps, data.id);
  console.log(`\n[${kind}: ${r.status} ${r.status === "failed" ? r.error + JSON.stringify(r.detail) : ""} $${(cost - c).toFixed(3)}, ${calls - n} calls, ${Math.round((Date.now() - t) / 1000)} s]`); return data.id; }
const before = new Set((await db.from("brand_items").select("id").eq("brand_id", B)).data!.map((i) => i.id));
await job("calendar");
const fresh = (await db.from("brand_items").select("*").eq("brand_id", B).order("slot")).data!.filter((i) => !before.has(i.id)) as any[];
for (const i of fresh) { const n = notesOf(i); console.log(`\n- [${i.kind}] ${i.title}\n  ${i.idea}\n  plan: ${n.plan}${n.sources.map((s) => `\n  STORY: ${s.title} ${s.url}`).join("")}`); }
const pick = [fresh.find((i) => i.kind === "history_story"), fresh.find((i) => i.kind === "explainer"), fresh.find((i) => i.kind === "howto")].filter(Boolean);
for (const i of pick) await approveIdea(brandStores(db).ideas, i.id);
const id = await job("week");
const result = (await db.from("brand_jobs").select("result").eq("id", id).single()).data!.result;
writeFileSync("../../out/podium-real.json", JSON.stringify({ pick, result }, null, 2));
const { basis } = TeamWorkSchema.parse(result);
for (const i of pick) { console.log(`\n\n=== ${i.title} [${i.kind}]`); for (const v of basis[i.id]?.versions ?? []) console.log(`\n${v.name} ${v.recommended ? `(RECOMMENDED: ${v.recommended})` : ""}\n  HOOK ${v.hooks.map((h) => h.spoken).join("\n  HOOK ")}\n    ${v.lines.map((l) => l.line).join("\n    ")}`); }
