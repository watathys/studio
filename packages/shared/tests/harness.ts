import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const MIGRATIONS_DIR = join(import.meta.dirname, "../../../supabase/migrations");

/** Just enough of Supabase for the migrations to run: roles, auth schema, realtime publication. */
const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;

  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;

  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;

  create publication supabase_realtime;

  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean not null default false, file_size_limit bigint, allowed_mime_types text[]);
`;

async function runMigrations(db: PGlite, wanted: (file: string) => boolean) {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql") && wanted(f))
    .sort();
  for (const file of files) {
    try {
      await db.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
    } catch (e) {
      throw new Error(`Migration ${file} failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

export async function createDb() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  await runMigrations(db, () => true);
  return db;
}

/** The database as it was just before migration `file`, and a way to run that file, to test what it does to old rows. */
export async function createDbBefore(file: string) {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  await runMigrations(db, (f) => f < file);
  return { db, migrate: () => runMigrations(db, (f) => f === file) };
}

export type Db = Awaited<ReturnType<typeof createDb>>;

/** Run a query the way PostgREST would: as a Supabase role, with a JWT subject. */
export async function sqlAs<T = Record<string, unknown>>(
  db: Db,
  role: "anon" | "authenticated" | "service_role",
  uid: string | null,
  sql: string,
  params: unknown[] = [],
) {
  await db.exec(`set role ${role}`);
  try {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid ?? ""]);
    return await db.query<T>(sql, params);
  } finally {
    await db.exec("reset role");
  }
}
