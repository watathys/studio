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

const TABLES = ["github_installations", "brands", "brand_briefs", "brand_items", "brand_jobs", "brand_reports", "social_account_daily", "brand_accounts"];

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
    await expect(as(A, `update public.brands set post_trial = false where id = $1`, [brand])).rejects.toThrow(DENIED);
    await expect(as(A, `update public.brand_items set status = 'posted' where id = $1`, [item])).rejects.toThrow(DENIED);
    await expect(as(A, `delete from public.brand_briefs where id = $1`, [brief])).rejects.toThrow(DENIED);
    await expect(as(A, `insert into public.brand_jobs (brand_id, kind) values ($1, 'week')`, [brand])).rejects.toThrow(DENIED);
    await expect(as(A, `insert into public.github_installations (workspace_id, installation_id, account_login, account_type, created_by)
      select workspace_id, 7, 'x', 'User', $1 from public.brands`, [A])).rejects.toThrow(DENIED);
  });

  it("keep an idea saved for later", async () => {
    await service(`update public.brand_items set status = 'saved' where id = $1`, [item]);
    expect((await as(A, `select status from public.brand_items where id = $1`, [item])).rows).toEqual([{ status: "saved" }]);
    await service(`update public.brand_items set status = 'idea' where id = $1`, [item]);
  });

  it("can be written by the service role", async () => {
    await service(`update public.brands set post_trial = false where id = $1`, [brand]);
    expect((await as(A, `select post_trial from public.brands`)).rows).toEqual([{ post_trial: false }]);
  });
});

describe("rules in the data", () => {
  it("keeps a GitHub-sourced brand tied to its installation and repo", async () => {
    await expect(
      service(`insert into public.brands (workspace_id, created_by, name, source_kind, source_url)
               select workspace_id, created_by, 'x', 'github', 'https://github.com/a/b' from public.brands`),
    ).rejects.toThrow(DENIED);
  });

  it("limits the time, and the rounds of changes to two", async () => {
    await expect(service(`update public.brand_items set revision_rounds = 3`)).rejects.toThrow(DENIED);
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

describe("scheduling and posting", () => {
  let ws: string;
  let render: string;
  let video: string;
  const inAnHour = new Date(Date.now() + 3_600_000).toISOString();
  const schedule = async (item: string, platforms: string[], when = inAnHour) =>
    (await service<{ ok: boolean }>(`select public.schedule_brand_item($1, $2, $3::jsonb) as ok`, [item, when, JSON.stringify(platforms.map((platform) => ({ platform })))])).rows[0]!.ok;
  const postsOf = async (item: string) =>
    (await db.query<{ id: string; platform: string; status: string }>(`select id, platform, status from public.brand_item_posts where item_id = $1 order by platform`, [item])).rows;
  const record = (post: string, externalId: string) => service<{ id: string }>(`select public.record_brand_post($1, $2, $3, true, now()) as id`, [post, render, externalId]);
  const itemRow = async () => (await db.query<{ status: string; scheduled_for: Date | null }>(`select status, scheduled_for, post_id from public.brand_items where id = $1`, [video])).rows[0]!;

  beforeAll(async () => {
    ws = (await db.query<{ workspace_id: string }>(`select workspace_id from public.brands limit 1`)).rows[0]!.workspace_id;
    for (const platform of ["instagram", "tiktok"]) {
      await db.query(
        `with a as (insert into public.social_accounts (workspace_id, platform, external_id, handle) values ($1, $2, '1789', 'kazzi') returning id)
         insert into public.brand_accounts (brand_id, platform, social_account_id) select $3, $2, id from a`,
        [ws, platform, brand],
      );
    }
    const project = (await db.query<{ id: string }>(`insert into public.projects (workspace_id, title, format) values ($1, 'p2', 'howto') returning id`, [ws])).rows[0]!.id;
    await db.query(`insert into public.shot_lists (project_id, version, json) values ($1, 1, '{}')`, [project]);
    render = (await db.query<{ id: string }>(`insert into public.renders (project_id, shot_list_version, kind, hook_letter, status) values ($1, 1, 'final', 'A', 'succeeded') returning id`, [project])).rows[0]!.id;
    video = (await db.query<{ id: string }>(
      `insert into public.brand_items (brand_id, brief_id, slot, kind, pillar, title, idea, hook_draft, status, project_id, final_render_id)
       values ($1, $2, 5, 'howto', 0, 't', 'i', '{}', 'finished', $3, $4) returning id`, [brand, brief, project, render])).rows[0]!.id;
  });

  it("lets only the service role call the functions", async () => {
    const calls = [
      `select public.schedule_brand_item('${video}', now(), '[]')`,
      `select public.unschedule_brand_item('${video}')`,
      `select public.unlink_brand_account('${brand}', 'tiktok')`,
      `select public.link_brand_account('${brand}', '${video}')`,
      `select * from private.half_sent_posts`,
      `select * from public.claim_brand_post('${video}', now())`,
      `select public.record_brand_post('${video}', '${render}', 'x', true, now())`,
    ];
    for (const sql of calls) {
      await expect(as(A, sql), sql).rejects.toThrow(DENIED);
      await expect(anon(sql), sql).rejects.toThrow(DENIED);
    }
  });

  it("puts only a finished video on a day, and only on platforms the brand has an account for", async () => {
    expect(await schedule(item, ["instagram"])).toBe(false); // still an idea
    expect(await schedule(video, ["instagram", "tiktok", "youtube"])).toBe(true);
    expect(await postsOf(video)).toMatchObject([{ platform: "instagram", status: "scheduled" }, { platform: "tiktok", status: "scheduled" }]);
    expect((await itemRow()).status).toBe("scheduled");
  });

  it("moves it, and takes it off again", async () => {
    expect(await schedule(video, ["tiktok"])).toBe(true);
    expect(await postsOf(video)).toMatchObject([{ platform: "tiktok" }]);
    expect((await service<{ ok: boolean }>(`select public.unschedule_brand_item($1) as ok`, [video])).rows[0]!.ok).toBe(true);
    expect(await itemRow()).toMatchObject({ status: "finished", scheduled_for: null });
    expect(await postsOf(video)).toEqual([]);
  });

  it("carries a half-sent upload on when the video is moved, taken off and put back", async () => {
    const tokens = async () => (await db.query<{ platform: string; publish_token: string | null }>(`select platform, publish_token from public.brand_item_posts where item_id = $1 order by platform`, [video])).rows;
    await schedule(video, ["instagram", "tiktok"]);
    await db.query(`update public.brand_item_posts set publish_token = 'U1' where item_id = $1 and platform = 'tiktok'`, [video]);
    await schedule(video, ["instagram", "tiktok"]);
    expect(await tokens()).toEqual([{ platform: "instagram", publish_token: null }, { platform: "tiktok", publish_token: "U1" }]);
    await service(`select public.unschedule_brand_item($1)`, [video]);
    await schedule(video, ["instagram"]);
    await schedule(video, ["tiktok"]);
    expect(await tokens()).toEqual([{ platform: "tiktok", publish_token: "U1" }]);
    expect((await db.query(`select 1 from private.half_sent_posts`)).rows).toHaveLength(0);
  });

  it("posts as the new account when another one is connected, and never carries an upload over to it", async () => {
    const link = async (account: string) => (await service<{ before: string | null }>(`select public.link_brand_account($1, $2) as before`, [brand, account])).rows[0]!.before;
    const before = (await db.query<{ social_account_id: string }>(`select social_account_id from public.brand_accounts where brand_id = $1 and platform = 'tiktok'`, [brand])).rows[0]!.social_account_id;
    const other = (await db.query<{ id: string }>(`insert into public.social_accounts (workspace_id, platform, external_id, handle) values ($1, 'tiktok', '42', 'other') returning id`, [ws])).rows[0]!.id;
    expect(await link(before)).toBeNull(); // the same one again changes nothing
    expect(await link(other)).toBe(before);
    expect((await db.query(`select social_account_id, publish_token from public.brand_item_posts where item_id = $1`, [video])).rows).toEqual([{ social_account_id: other, publish_token: null }]);
    expect(await link(before)).toBe(other);
    await expect(link(video)).rejects.toThrow(/not in the workspace/);
  });

  it("can still delete a video that was half sent", async () => {
    await db.exec("begin");
    await db.query(`update public.brand_item_posts set publish_token = 'U2' where item_id = $1`, [video]);
    await db.query(`delete from public.brand_items where id = $1`, [video]);
    expect((await db.query(`select 1 from private.half_sent_posts`)).rows).toHaveLength(0);
    await db.exec("rollback");
  });

  it("keeps the upload link away from the browser, and the rest readable to members only", async () => {
    await schedule(video, ["instagram", "tiktok"]);
    expect((await as(B, `select id, platform, status, note from public.brand_item_posts`)).rows).toHaveLength(2);
    expect((await as(C, `select id from public.brand_item_posts`)).rows).toHaveLength(0);
    await expect(as(A, `select publish_token from public.brand_item_posts`)).rejects.toThrow(DENIED);
    await expect(as(A, `update public.brand_item_posts set status = 'posted'`)).rejects.toThrow(DENIED);
  });

  it("gives a post to exactly one claimer, counts the attempt, and holds the schedule still meanwhile", async () => {
    const [instagram] = await postsOf(video);
    const claim = () => service<{ status: string; attempts: number }>(`select * from public.claim_brand_post($1, now() - interval '15 minutes')`, [instagram!.id]);
    expect((await claim()).rows).toMatchObject([{ status: "posting", attempts: 1 }]);
    expect((await claim()).rows).toHaveLength(0); // a fresh claim is left alone
    expect(await schedule(video, ["tiktok"])).toBe(false);
    // The updated_at trigger would reset the clock, so switch it off for this one backdating.
    await db.exec(`alter table public.brand_item_posts disable trigger brand_item_posts_set_updated_at`);
    await db.query(`update public.brand_item_posts set updated_at = now() - interval '1 hour' where id = $1`, [instagram!.id]);
    await db.exec(`alter table public.brand_item_posts enable trigger brand_item_posts_set_updated_at`);
    expect((await claim()).rows).toMatchObject([{ attempts: 2 }]); // a dead one is taken over
  });

  it("writes a post down once, and calls the video posted when every platform has it", async () => {
    const [instagram, tiktok] = await postsOf(video);
    const one = await record(instagram!.id, "M1");
    const two = await record(instagram!.id, "M1");
    expect(two.rows[0]!.id).toBe(one.rows[0]!.id);
    expect((await db.query(`select 1 from public.posts where external_id = 'M1'`)).rows).toHaveLength(1);
    expect(await itemRow()).toMatchObject({ status: "scheduled", post_id: one.rows[0]!.id }); // TikTok is still to come

    await db.exec("begin");
    await record(tiktok!.id, "T1");
    expect(await itemRow()).toMatchObject({ status: "posted", post_id: one.rows[0]!.id });
    expect((await db.query(`select status from public.projects where title = 'p2'`)).rows).toEqual([{ status: "posted" }]);
    await db.exec("rollback");
  });

  it("takes an account off the brand with what it still had to post, and calls the video posted when the rest is out", async () => {
    const unlink = async (platform: string) =>
      (await service<{ account: string | null }>(`select public.unlink_brand_account($1, $2) as account`, [brand, platform])).rows[0]!.account;
    expect((await itemRow()).status).toBe("scheduled"); // out on Instagram, still to go to TikTok
    expect(await unlink("tiktok")).toEqual(expect.any(String));
    expect(await postsOf(video)).toMatchObject([{ platform: "instagram", status: "posted" }]);
    expect((await itemRow()).status).toBe("posted");
    expect((await db.query(`select platform from public.brand_accounts where brand_id = $1`, [brand])).rows).toEqual([{ platform: "instagram" }]);
    expect(await unlink("tiktok")).toBeNull(); // already off
  });
});

describe("brand jobs", () => {
  it("allows one queued or running job of a kind per brand", async () => {
    await service(`insert into public.brand_jobs (brand_id, kind, status) values ($1, 'calendar', 'queued')`, [brand]);
    await expect(service(`insert into public.brand_jobs (brand_id, kind) values ($1, 'calendar')`, [brand])).rejects.toThrow(/unique|duplicate/i);
    await service(`update public.brand_jobs set status = 'succeeded' where kind = 'calendar'`);
    await service(`insert into public.brand_jobs (brand_id, kind) values ($1, 'calendar')`, [brand]);
    await service(`insert into public.brand_jobs (brand_id, kind) values ($1, 'script')`, [brand]);
    await expect(service(`insert into public.brand_jobs (brand_id, kind) values ($1, 'video')`, [brand])).rejects.toThrow(/brand_jobs_kind_check/);
  });
});
