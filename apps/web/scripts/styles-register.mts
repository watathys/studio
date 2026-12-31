// Puts our own styles (catalog, guide, preview clip) in the database in .env.local, so the app can offer them.
//   pnpm styles:register            says what it would do
//   pnpm styles:register --write    does it
//   ... --only=watercolor,impasto   just these
//
// Only adds and updates first-party styles, never deletes. A version is never rewritten, since projects depend on it:
// a style whose catalog or guide changed gets a new version. Clips come from packages/renderer/out/previews/<slug>.mp4.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { createClient } from "@supabase/supabase-js";
import { STYLE_PREVIEWS_BUCKET } from "../../../packages/shared/index";
import { FILM_STYLE_DATA } from "../../../packages/renderer/src/film-styles";
import { FIRST_PARTY_STYLE_DATA, RETIRED_STYLES, type FirstPartyStyle } from "../../../packages/renderer/src/style-data";

const WRITE = process.argv.includes("--write");
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice("--only=".length).split(",");
const CLIPS = join(process.cwd(), "../../packages/renderer/out/previews");

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing (run via `pnpm styles:register`)");
const db = createClient(url, key, { auth: { persistSession: false } });

function must<T>(what: string, r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
}

async function register(s: FirstPartyStyle): Promise<string> {
  const row = must("read style", await db.from("styles").select("id, creator_id, preview_url").eq("slug", s.slug).maybeSingle());
  if (row?.creator_id) throw new Error(`${s.slug} belongs to a creator; not touching it`);
  const last = row
    ? must("read version", await db.from("style_versions").select("version, catalog, guide_md").eq("style_id", row.id).order("version", { ascending: false }).limit(1).maybeSingle())
    : null;
  const catalog = JSON.parse(JSON.stringify(s.catalog)) as unknown;
  const same = last !== null && last.guide_md === s.guideMd && isDeepStrictEqual(last.catalog, catalog);
  const version = same ? last.version : (last?.version ?? 0) + 1;
  const file = join(CLIPS, `${s.slug}.mp4`);
  const clip = existsSync(file);
  const says = `${row ? "update" : "add   "} ${s.slug.padEnd(13)} ${same ? `v${version} unchanged` : `new v${version}`}, ${clip ? "preview clip" : "NO preview clip"}`;
  if (!WRITE) return says;

  // the style goes live last, once everything it needs is there
  const id = row?.id ?? must("add style", await db.from("styles").insert({ slug: s.slug, name: s.name, kind: s.kind, status: "draft" }).select("id").single())!.id;
  if (!same) must("add version", await db.from("style_versions").insert({ style_id: id, version, catalog: catalog as never, guide_md: s.guideMd }));
  let preview = row?.preview_url ?? null;
  if (clip) {
    const path = `${s.slug}/v${version}/preview.mp4`;
    must("upload clip", await db.storage.from(STYLE_PREVIEWS_BUCKET).upload(path, readFileSync(file), { contentType: "video/mp4", upsert: true }));
    preview = db.storage.from(STYLE_PREVIEWS_BUCKET).getPublicUrl(path).data.publicUrl;
  }
  must("publish style", await db.from("styles").update({ name: s.name, kind: s.kind, status: "live", preview_url: preview }).eq("id", id));
  return says;
}

const offered = [...FIRST_PARTY_STYLE_DATA, ...FILM_STYLE_DATA].filter((s) => !RETIRED_STYLES.includes(s.slug));
const unknown = ONLY?.filter((slug) => !offered.some((s) => s.slug === slug)) ?? [];
if (unknown.length) throw new Error(`No such style: ${unknown.join(", ")}`);

console.log(`${WRITE ? "Writing to" : "Dry run on"} ${new URL(url).host}`);
for (const s of offered) if (!ONLY || ONLY.includes(s.slug)) console.log(" ", await register(s));
if (!WRITE) console.log("Nothing was changed. Add --write to do it.");
