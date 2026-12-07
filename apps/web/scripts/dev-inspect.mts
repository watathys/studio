// Read-only look at the Supabase project the app talks to. Prints counts, never keys.
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL ?? "";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
console.log("host:", new URL(url).host, new URL(url).hostname.endsWith("supabase.co") ? "(hosted project)" : "(not a hosted project)");

const db = createClient(url, key, { auth: { persistSession: false } });
for (const table of ["profiles", "workspaces", "styles", "style_versions", "projects", "scripts", "shot_lists", "renders"]) {
  const { count, error } = await db.from(table).select("*", { count: "exact", head: true });
  console.log(table.padEnd(15), error ? `ERROR ${error.message}` : count);
}
const { data: styles } = await db.from("styles").select("slug, name, status, preview_url");
console.log("styles:", JSON.stringify(styles));
const { data: users } = await db.auth.admin.listUsers({ perPage: 20 });
console.log("auth users:", users?.users.map((u) => u.email));
const { error: kindErr } = await db.from("revision_notes").select("kind").limit(1);
console.log("review migration (revision_notes.kind):", kindErr ? "NOT applied" : "applied");
const { error: changesErr } = await db.from("shot_lists").select("changes").limit(1);
console.log("what_changed migration (shot_lists.changes):", changesErr ? "NOT applied" : "applied");
const { data: buckets } = await db.storage.listBuckets();
console.log("buckets:", buckets?.map((b) => `${b.id}${b.public ? "(public)" : ""}`).join(", "));
