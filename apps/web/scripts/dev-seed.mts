// LOCAL TESTING ONLY. Run from the repo root:
//   pnpm dev:seed            create/refresh the test user, 3 sample styles, a sample project and a sample business,
//                            print a one-click login link
//   pnpm dev:seed --remove   delete all of it again
//
// Talks to the Supabase project in .env.local with the service role. Everything it
// creates is labelled "Sample ·" / sample-* so it is easy to spot and to remove.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { CATALOG } from "../../../packages/renderer/src/lantern-pro/catalog";
import { GUIDE_MD } from "../../../packages/renderer/src/lantern-pro/guide";
import { removeBrand, seedBrand } from "./dev-sample-brand.mts";
import { removeProject, seedProject } from "./dev-sample-project.mts";

if (process.env.NODE_ENV === "production") throw new Error("dev-seed refuses to run with NODE_ENV=production");

// `pnpm dev:seed --email you@example.com --credits 100` tops up your own account (it must have signed up first).
const arg = (name: string) => process.argv[process.argv.indexOf(`--${name}`) + 1];
const EMAIL = process.argv.includes("--email") ? String(arg("email")) : "tester@example.com";
const CREDITS = process.argv.includes("--credits") ? Number(arg("credits")) : 20;
const APP_URL = process.env.DEV_APP_URL ?? "http://localhost:3000";
const PREVIEW_DIR = join(process.cwd(), "public", "dev-previews");

// Placeholder clips (animated colour fields), not real renders.
const SAMPLES = [
  { slug: "sample-warm-dusk", name: "Sample · Warm Dusk", kind: "3d", views: 1_200_000, colors: ["#f59e0b", "#9a3412", "#1e1b4b"] },
  { slug: "sample-paper-cut", name: "Sample · Paper Cut", kind: "2d", views: 480_000, colors: ["#f4f1ea", "#d9480f", "#2b2b2b"] },
  { slug: "sample-neon-ink", name: "Sample · Neon Ink", kind: "2d", views: 2_300_000, colors: ["#0b0b1a", "#22d3ee", "#e879f9"] },
] as const;

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing (run via `pnpm dev:seed`)");
const db = createClient(url, key, { auth: { persistSession: false } });

async function findUser() {
  const { data, error } = await db.auth.admin.listUsers({ perPage: 200 });
  if (error) throw error;
  return data.users.find((u) => u.email === EMAIL) ?? null;
}

async function remove() {
  await removeBrand(db);
  await removeProject(db);
  const { error } = await db.from("styles").delete().or("slug.like.sample-%,slug.eq.lantern-pro");
  if (error) throw error;
  const user = await findUser();
  if (user) {
    const { error: e } = await db.auth.admin.deleteUser(user.id);
    if (e) throw e;
  }
  rmSync(PREVIEW_DIR, { recursive: true, force: true });
  console.log("Removed the test user, the sample-* styles and the preview clips.");
}

function makePreview(slug: string, colors: readonly string[]) {
  const file = join(PREVIEW_DIR, `${slug}.mp4`);
  if (existsSync(file)) return;
  const [c0, c1, c2] = colors.map((c) => c.replace("#", "0x"));
  execFileSync(
    "ffmpeg",
    [
      "-y", "-loglevel", "error",
      "-f", "lavfi", "-i", `gradients=s=540x960:r=30:d=4:speed=0.04:nb_colors=3:c0=${c0}:c1=${c1}:c2=${c2}:seed=${slug.length * 7}`,
      "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "26", "-preset", "veryfast", "-movflags", "+faststart", "-an",
      file,
    ],
    { stdio: "inherit" },
  );
}

async function seedStyles() {
  mkdirSync(PREVIEW_DIR, { recursive: true });
  for (const s of SAMPLES) {
    makePreview(s.slug, s.colors);
    const { error } = await db.from("styles").upsert(
      {
        slug: s.slug,
        name: s.name,
        kind: s.kind,
        status: "live",
        preview_url: `/dev-previews/${s.slug}.mp4`,
        views_claimed: null, // unverified claims are not allowed any more (styles_views_claimed_needs_verification)
        views_verified: false,
      },
      { onConflict: "slug" },
    );
    if (error) throw error;
  }
}

// The one style the renderer can actually draw today: Lantern Pro, with its real catalog and guide, so the planner
// and the render worker have something to work with. Idempotent (v1 is rewritten each run).
async function seedLanternPro() {
  const { data: style, error } = await db
    .from("styles")
    .upsert({ slug: "lantern-pro", name: "Lantern Pro", kind: "3d", status: "live", preview_url: null }, { onConflict: "slug" })
    .select("id")
    .single();
  if (error) throw error;
  const { error: e } = await db
    .from("style_versions")
    .upsert({ style_id: style.id, version: 1, catalog: CATALOG as never, guide_md: GUIDE_MD }, { onConflict: "style_id,version" });
  if (e) throw e;
}

async function seedUser() {
  let user = await findUser();
  if (!user) {
    const { data, error } = await db.auth.admin.createUser({ email: EMAIL, email_confirm: true });
    if (error) throw error;
    user = data.user;
  }
  // Credits only change through the ledger (a trigger keeps profiles.credits in sync).
  const { data: profile, error } = await db.from("profiles").select("credits").eq("id", user.id).single();
  if (error) throw error;
  if (profile.credits < CREDITS) {
    const { error: e } = await db.from("credit_ledger").insert({ profile_id: user.id, delta: CREDITS - profile.credits, reason: "dev-seed" });
    if (e) throw e;
  }
  return user;
}

async function loginLink(next: string) {
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: EMAIL });
  if (error) throw error;
  return `${APP_URL}/auth/dev-login?token_hash=${data.properties.hashed_token}&next=${encodeURIComponent(next)}`;
}

if (process.argv.includes("--remove")) {
  if (EMAIL !== "tester@example.com") throw new Error("--remove only deletes the tester@example.com user, never a real account");
  await remove();
} else {
  await seedStyles();
  await seedLanternPro();
  const user = await seedUser();
  const { data } = await db.from("profiles").select("credits").eq("id", user.id).single();
  console.log(`Test user: ${EMAIL}  (credits: ${data?.credits})`);
  console.log(`Sample styles: ${SAMPLES.map((s) => s.slug).join(", ")}`);
  const projectId = await seedProject(db, user.id);
  const base = `${APP_URL}/app/projects/${projectId}`;
  console.log(`Sample project:\n  ${base}\n  ${base}/script\n  ${base}/review`);
  const brandId = await seedBrand(db, user.id);
  console.log(`Sample business: ${APP_URL}/app/brands/${brandId}`);
  console.log(`\nOne-click login, opens the sample business (single use, valid ~1 hour; run \`pnpm dev:seed\` again for a fresh one):\n${await loginLink(`/app/brands/${brandId}`)}\n`);
}
