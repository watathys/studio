import { beforeAll, describe, expect, it } from "vitest";
import { createDbBefore, type Db } from "./harness";

/** What the video flow migration does to a brand that was already using the old calendar and queue. */

const USER = "00000000-0000-4000-8000-0000000000f1";
let db: Db;

const itemOf = async (title: string) =>
  (await db.query<Record<string, unknown>>(`select status, scheduled_for, note, revision_rounds, post_id from public.brand_items where title = $1`, [title])).rows[0]!;

beforeAll(async () => {
  const before = await createDbBefore("20261223140001_video_flow.sql");
  db = before.db;
  const one = async (sql: string, params: unknown[] = []) => (await db.query<{ id: string }>(sql, params)).rows[0]!.id;
  await db.query(`insert into auth.users (id, email) values ($1, 'f@example.com')`, [USER]);
  const ws = await one(`select workspace_id as id from public.workspace_members where profile_id = $1`, [USER]);
  const account = await one(`insert into public.social_accounts (workspace_id, platform, external_id, handle) values ($1, 'instagram', '1', 'h') returning id`, [ws]);
  const brand = await one(
    `insert into public.brands (workspace_id, created_by, name, source_kind, source_url, social_account_id) values ($1, $2, 'B', 'website', 'https://b.test', $3) returning id`,
    [ws, USER, account],
  );
  const brief = await one(`insert into public.brand_briefs (brand_id, version, body) values ($1, 1, '{}') returning id`, [brand]);
  const project = await one(`insert into public.projects (workspace_id, title, format) values ($1, 'p', 'howto') returning id`, [ws]);
  await db.query(`insert into public.shot_lists (project_id, version, json) values ($1, 1, '{}')`, [project]);
  const render = await one(`insert into public.renders (project_id, shot_list_version, kind, hook_letter, status) values ($1, 1, 'final', 'A', 'succeeded') returning id`, [project]);
  const post = await one(`insert into public.posts (render_id, social_account_id, platform, external_id) values ($1, $2, 'instagram', 'M1') returning id`, [render, account]);

  const rows: [title: string, status: string, final: string | null, post: string | null][] = [
    ["idea", "idea", null, null],
    ["review", "in_review", null, null],
    ["scheduled", "scheduled", render, null],
    ["held", "needs_attention", render, null],
    ["stuck", "needs_attention", null, null],
    ["posting", "posting", render, null],
    ["posted", "posted", render, post],
  ];
  for (const [slot, [title, status, final, posted]] of rows.entries()) {
    await db.query(
      `insert into public.brand_items (brand_id, brief_id, slot, scheduled_for, kind, pillar, title, idea, hook_draft, status, final_render_id, post_id)
       values ($1, $2, $3, now(), 'howto', 0, $4, 'i', '{}', $5, $6, $7)`,
      [brand, brief, slot, title, status, final, posted],
    );
  }
  await db.query(`insert into public.brand_jobs (brand_id, kind, status, payload, created_at) values ($1, 'week', 'succeeded', '{"results": {"channel": "old"}}', now() - interval '2 days')`, [brand]);
  await db.query(`insert into public.brand_jobs (brand_id, kind, status, payload) values ($1, 'week', 'succeeded', '{"results": {"channel": "new"}}'), ($1, 'week', 'succeeded', '{}')`, [brand]);
  await before.migrate();
}, 60_000);

describe("the video flow migration", () => {
  it("leaves ideas and scripts where they were, without the dates nobody picked", async () => {
    expect(await itemOf("idea")).toMatchObject({ status: "idea", scheduled_for: null, revision_rounds: 0 });
    expect(await itemOf("review")).toMatchObject({ status: "in_review", scheduled_for: null });
  });

  it("puts finished videos on the calendar with no day, so nothing posts on its own", async () => {
    expect(await itemOf("scheduled")).toMatchObject({ status: "finished", scheduled_for: null });
    expect(await itemOf("held")).toMatchObject({ status: "finished", scheduled_for: null });
  });

  it("warns about a video that was being posted, and fails one that has no video", async () => {
    expect(await itemOf("posting")).toMatchObject({ status: "finished", note: expect.stringContaining("Check the account") });
    expect(await itemOf("stuck")).toMatchObject({ status: "failed" });
  });

  it("keeps what was posted, its day and its post", async () => {
    const posted = await itemOf("posted");
    expect(posted).toMatchObject({ status: "posted" });
    expect(posted.scheduled_for).not.toBeNull();
    expect((await db.query(`select platform, status, post_id from public.brand_item_posts`)).rows).toEqual([{ platform: "instagram", status: "posted", post_id: posted.post_id }]);
  });

  it("keeps the connected account and the newest results file", async () => {
    expect((await db.query(`select platform from public.brand_accounts`)).rows).toEqual([{ platform: "instagram" }]);
    expect((await db.query(`select past_results from public.brands`)).rows).toEqual([{ past_results: { channel: "new" } }]);
  });
});
