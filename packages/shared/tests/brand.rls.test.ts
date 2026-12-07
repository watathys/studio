import { beforeAll, describe, expect, it } from "vitest";
import { createDb, sqlAs, type Db } from "./harness";

const A = "00000000-0000-4000-8000-0000000000e1"; // workspace owner
const B = "00000000-0000-4000-8000-0000000000e2"; // editor in A's workspace
const C = "00000000-0000-4000-8000-0000000000e3"; // outsider

let db: Db;
let brand: string;
let brief: string;
let item: string;

const as = (uid: string, sql: string, params: unknown[] = []) => sqlAs(db, "authenticated", uid, sql, params);
const anon = (sql: string, params: unknown[] = []) => sqlAs(db, "anon", null, sql, params);
const service = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => sqlAs<T>(db, "service_role", null, sql, params);
const DENIED = /permission denied|row-level security|violates/i;

const TABLES = ["github_installations", "brands", "brand_briefs", "brand_items", "brand_jobs", "brand_reports", "social_account_daily"];

beforeAll(async () => {
  db = await createDb();
  await db.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${A}', 'a@example.com', '{}'), ('${B}', 'b@example.com', '{}'), ('${C}', 'c@example.com', '{}');
  `);
  const ws = (await db.query<{ workspace_id: string }>(`select workspace_id from public.workspace_members where profile_id = '${A}'`)).rows[0]!.workspace_id;
  await db.query(`insert into public.workspace_members (workspace_id, profile_id, role) values ($1, $2, 'editor')`, [ws, B]);

  const inst = (await db.query<{ id: string }>(
    `insert into public.github_installations (workspace_id, installation_id, account_login, account_type, created_by)
     values ($1, 42, 'junbi', 'Organization', $2) returning id`, [ws, A])).rows[0]!.id;
  brand = (await db.query<{ id: string }>(
    `insert into public.brands (workspace_id, created_by, name, source_kind, source_url, github_installation_id, github_repo)
     values ($1, $2, 'Junbi', 'github', 'https://github.com/junbi/junbi', $3, 'junbi/junbi') returning id`, [ws, A, inst])).rows[0]!.id;
  brief = (await db.query<{ id: string }>(
    `insert into public.brand_briefs (brand_id, version, body) values ($1, 1, '{}') returning id`, [brand])).rows[0]!.id;
  item = (await db.query<{ id: string }>(
    `insert into public.brand_items (brand_id, brief_id, slot, scheduled_for, kind, pillar, title, idea, hook_draft)
     values ($1, $2, 0, now(), 'howto', 0, 't', 'i', '{"spoken":"x","on_screen":""}') returning id`, [brand, brief])).rows[0]!.id;
  await db.query(`insert into public.brand_jobs (brand_id, kind) values ($1, 'brief')`, [brand]);
  await db.query(`insert into public.brand_reports (brand_id, period, stats) values ($1, '2026-11-01', '{}')`, [brand]);
}, 60_000);

describe("brand tables", () => {
  it("show workspace members everything about their brands", async () => {
    for (const uid of [A, B]) {
      expect((await as(uid, `select id from public.brands`)).rows).toHaveLength(1);
      expect((await as(uid, `select id from public.brand_briefs`)).rows).toHaveLength(1);
      expect((await as(uid, `select id from public.brand_items`)).rows).toHaveLength(1);
      expect((await as(uid, `select id from public.brand_jobs`)).rows).toHaveLength(1);
      expect((await as(uid, `select id from public.brand_reports`)).rows).toHaveLength(1);
      expect((await as(uid, `select id from public.github_installations`)).rows).toHaveLength(1);
    }
  });

  it("show an outsider nothing", async () => {
    for (const t of TABLES) expect((await as(C, `select 1 from public.${t}`)).rows, t).toHaveLength(0);
  });

  it("show a signed-out visitor nothing", async () => {
    for (const t of TABLES) await expect(anon(`select 1 from public.${t}`), t).rejects.toThrow(DENIED);
  });

  it("cannot be written to from the browser, even by the owner", async () => {
    await expect(as(A, `update public.brands set auto_post = true where id = $1`, [brand])).rejects.toThrow(DENIED);
    await expect(as(A, `update public.brand_items set status = 'posted' where id = $1`, [item])).rejects.toThrow(DENIED);
    await expect(as(A, `delete from public.brand_briefs where id = $1`, [brief])).rejects.toThrow(DENIED);
    await expect(as(A, `insert into public.brand_jobs (brand_id, kind) values ($1, 'week')`, [brand])).rejects.toThrow(DENIED);
    await expect(as(A, `insert into public.github_installations (workspace_id, installation_id, account_login, account_type, created_by)
      select workspace_id, 7, 'x', 'User', $1 from public.brands`, [A])).rejects.toThrow(DENIED);
  });

  it("can be written by the service role", async () => {
    await service(`update public.brands set auto_post = true where id = $1`, [brand]);
    expect((await as(A, `select auto_post from public.brands`)).rows).toEqual([{ auto_post: true }]);
  });
});

describe("rules in the data", () => {
  it("keeps a GitHub-sourced brand tied to its installation and repo", async () => {
    await expect(
      service(`insert into public.brands (workspace_id, created_by, name, source_kind, source_url)
               select workspace_id, created_by, 'x', 'github', 'https://github.com/a/b' from public.brands`),
    ).rejects.toThrow(DENIED);
  });

  it("limits cadence and time", async () => {
    await expect(service(`update public.brands set posts_per_week = 8`)).rejects.toThrow(DENIED);
    await expect(service(`update public.brands set post_time = '25:00'`)).rejects.toThrow(DENIED);
  });

  it("freezes an approved brief, including against the service role", async () => {
    await service(`update public.brand_briefs set body = '{"name":"edited"}' where id = $1`, [brief]); // still a draft
    await service(`update public.brand_briefs set status = 'approved', approved_by = $2, approved_at = now() where id = $1`, [brief, A]);
    await expect(service(`update public.brand_briefs set body = '{"name":"sneaky"}' where id = $1`, [brief])).rejects.toThrow(/approved brief/);
    await expect(service(`update public.brand_briefs set status = 'draft', approved_at = null where id = $1`, [brief])).rejects.toThrow(/approved brief|violates/);
  });

  it("will not mark a brief approved without saying when", async () => {
    await expect(service(`insert into public.brand_briefs (brand_id, version, body, status) values ($1, 2, '{}', 'approved')`, [brand])).rejects.toThrow(DENIED);
  });

  it("keeps one project in one calendar slot", async () => {
    const p = (await db.query<{ id: string }>(
      `insert into public.projects (workspace_id, title, format) select workspace_id, 'p', 'howto' from public.brands returning id`)).rows[0]!.id;
    await service(`update public.brand_items set project_id = $1 where id = $2`, [p, item]);
    await expect(
      service(`insert into public.brand_items (brand_id, brief_id, slot, scheduled_for, kind, pillar, title, idea, hook_draft, project_id)
               values ($1, $2, 1, now(), 'howto', 0, 't', 'i', '{}', $3)`, [brand, brief, p]),
    ).rejects.toThrow(DENIED);
  });

  it("only takes valid report periods", async () => {
    await expect(service(`insert into public.brand_reports (brand_id, period, stats) values ($1, '2026-11-15', '{}')`, [brand])).rejects.toThrow(DENIED);
  });
});

describe("posting functions", () => {
  let scheduled: string;
  let render: string;
  let account: string;
  beforeAll(async () => {
    const ws = (await db.query<{ workspace_id: string }>(`select workspace_id from public.brands limit 1`)).rows[0]!.workspace_id;
    account = (await db.query<{ id: string }>(`insert into public.social_accounts (workspace_id, platform, external_id, handle) values ($1, 'instagram', '1789', 'kazzi') returning id`, [ws])).rows[0]!.id;
    const project = (await db.query<{ id: string }>(`insert into public.projects (workspace_id, title, format) values ($1, 'p2', 'howto') returning id`, [ws])).rows[0]!.id;
    await db.query(`insert into public.shot_lists (project_id, version, json) values ($1, 1, '{}')`, [project]);
    render = (await db.query<{ id: string }>(`insert into public.renders (project_id, shot_list_version, kind, hook_letter, status) values ($1, 1, 'final', 'A', 'succeeded') returning id`, [project])).rows[0]!.id;
    scheduled = (await db.query<{ id: string }>(
      `insert into public.brand_items (brand_id, brief_id, slot, scheduled_for, kind, pillar, title, idea, hook_draft, status, project_id, final_render_id)
       values ($1, $2, 5, now(), 'howto', 0, 't', 'i', '{}', 'scheduled', $3, $4) returning id`, [brand, brief, project, render])).rows[0]!.id;
  });

  it("lets only the service role call them", async () => {
    await expect(as(A, `select * from public.claim_brand_post($1, now())`, [scheduled])).rejects.toThrow(DENIED);
    await expect(as(A, `select public.record_brand_post($1, $2, $3, 'x', true, now())`, [scheduled, render, account])).rejects.toThrow(DENIED);
    await expect(anon(`select * from public.claim_brand_post($1, now())`, [scheduled])).rejects.toThrow(DENIED);
  });

  it("gives a video to exactly one claimer, and counts the attempt", async () => {
    const stale = "now() - interval '15 minutes'";
    const first = await service<{ status: string; attempts: number }>(`select * from public.claim_brand_post($1, ${stale})`, [scheduled]);
    expect(first.rows).toMatchObject([{ status: "posting", attempts: 1 }]);
    expect((await service(`select * from public.claim_brand_post($1, ${stale})`, [scheduled])).rows).toHaveLength(0); // a fresh claim is left alone
    // The updated_at trigger would reset the clock, so switch it off for this one backdating.
    await db.exec(`alter table public.brand_items disable trigger brand_items_set_updated_at`);
    await db.query(`update public.brand_items set updated_at = now() - interval '1 hour' where id = $1`, [scheduled]);
    await db.exec(`alter table public.brand_items enable trigger brand_items_set_updated_at`);
    expect((await service<{ attempts: number }>(`select * from public.claim_brand_post($1, ${stale})`, [scheduled])).rows).toMatchObject([{ attempts: 2 }]); // a dead one is taken over
  });

  it("writes a post down once, however often it is asked", async () => {
    const one = await service<{ record_brand_post: string }>(`select public.record_brand_post($1, $2, $3, 'M1', true, now())`, [scheduled, render, account]);
    const two = await service<{ record_brand_post: string }>(`select public.record_brand_post($1, $2, $3, 'M1', true, now())`, [scheduled, render, account]);
    expect(two.rows[0]!.record_brand_post).toBe(one.rows[0]!.record_brand_post);
    expect((await db.query(`select 1 from public.posts where external_id = 'M1'`)).rows).toHaveLength(1);
    expect((await db.query(`select status, post_id from public.brand_items where id = $1`, [scheduled])).rows).toMatchObject([{ status: "posted" }]);
    expect((await db.query(`select status from public.projects where title = 'p2'`)).rows).toEqual([{ status: "posted" }]);
  });

  it("allows one queued or running job of a kind per brand", async () => {
    await service(`insert into public.brand_jobs (brand_id, kind, status) values ($1, 'calendar', 'queued')`, [brand]);
    await expect(service(`insert into public.brand_jobs (brand_id, kind) values ($1, 'calendar')`, [brand])).rejects.toThrow(/unique|duplicate/i);
    await service(`update public.brand_jobs set status = 'succeeded' where kind = 'calendar'`);
    await service(`insert into public.brand_jobs (brand_id, kind) values ($1, 'calendar')`, [brand]);
  });
});
