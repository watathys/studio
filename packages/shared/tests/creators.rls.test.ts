import { beforeAll, describe, expect, it } from "vitest";
import { createDb, sqlAs, type Db } from "./harness";

const ADA = "00000000-0000-4000-8000-0000000000a1"; // approved creator
const BEN = "00000000-0000-4000-8000-0000000000b1"; // applicant
const CAL = "00000000-0000-4000-8000-0000000000c1"; // customer (not a creator)
const DEE = "00000000-0000-4000-8000-0000000000d1"; // another approved creator

let db: Db;
let styleAda: string;
let styleDee: string;
let versionAda: string;
let versionDee: string;
let acceptanceAda: string;

const as = (uid: string, sql: string, params: unknown[] = []) => sqlAs(db, "authenticated", uid, sql, params);
const anon = (sql: string, params: unknown[] = []) => sqlAs(db, "anon", null, sql, params);
const service = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => sqlAs<T>(db, "service_role", null, sql, params);
const DENIED = /permission denied|row-level security|violates/i;

const sub = (style: string, creator: string, acceptance: string, version: number) =>
  service<{ id: string }>(
    `insert into public.style_submissions (style_id, creator_id, acceptance_id, version, archive_path)
     values ($1, $2, $3, $4, 'x/y/pack.zip') returning id`,
    [style, creator, acceptance, version],
  ).then((r) => r.rows[0]!.id);

beforeAll(async () => {
  db = await createDb();
  await db.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${ADA}', 'ada@example.com', '{"full_name":"Ada"}'),
      ('${BEN}', 'ben@example.com', '{}'),
      ('${CAL}', 'cal@example.com', '{}'),
      ('${DEE}', 'dee@example.com', '{}');
    insert into public.creator_profiles (profile_id, handle, public_name, pitch, status) values
      ('${ADA}', 'ada-draws', 'Ada Draws', 'I paint dioramas for short films.', 'approved'),
      ('${DEE}', 'dee-makes', 'Dee Makes', 'Clay worlds, lit like the movies.', 'approved');
    insert into public.styles (slug, name, kind, status, creator_id, revenue_share) values
      ('ada-diorama', 'Ada Diorama', '2d', 'live', '${ADA}', 0.3),
      ('dee-clay', 'Dee Clay', '3d', 'live', '${DEE}', 0.5);
  `);
  styleAda = (await db.query<{ id: string }>(`select id from public.styles where slug = 'ada-diorama'`)).rows[0]!.id;
  styleDee = (await db.query<{ id: string }>(`select id from public.styles where slug = 'dee-clay'`)).rows[0]!.id;
  versionAda = (await db.query<{ id: string }>(`insert into public.style_versions (style_id, version) values ('${styleAda}', 1) returning id`)).rows[0]!.id;
  versionDee = (await db.query<{ id: string }>(`insert into public.style_versions (style_id, version) values ('${styleDee}', 1) returning id`)).rows[0]!.id;
  acceptanceAda = (await service<{ id: string }>(
    `insert into public.partner_terms_acceptances (profile_id, terms_version, revenue_share, owns_or_licenses) values ($1, 'v1', 0.3, true) returning id`,
    [ADA],
  )).rows[0]!.id;
}, 60_000);

describe("applying", () => {
  it("lets anyone signed in apply, as 'applied', and read only their own application", async () => {
    await as(BEN, `insert into public.creator_profiles (profile_id, handle, public_name, pitch) values ($1, 'ben-b', 'Ben B', 'Paper cut-outs with a lot of heart.')`, [BEN]);
    expect((await as(BEN, `select status from public.creator_profiles`)).rows).toEqual([{ status: "applied" }]);
    expect((await as(CAL, `select 1 from public.creator_profiles`)).rows).toHaveLength(0);
    expect((await anon(`select 1 from public.creator_profiles`).catch(() => ({ rows: [] }))).rows).toHaveLength(0);
  });
  it("does not let you apply as someone else, or approve yourself", async () => {
    await expect(as(CAL, `insert into public.creator_profiles (profile_id, handle, public_name, pitch) values ($1, 'cal-c', 'Cal', 'Not really me applying here.')`, [ADA])).rejects.toThrow(DENIED);
    await expect(
      as(CAL, `insert into public.creator_profiles (profile_id, handle, public_name, pitch, status) values ($1, 'cal-c', 'Cal', 'Straight to approved please.', 'approved')`, [CAL]),
    ).rejects.toThrow(DENIED);
    await expect(as(BEN, `update public.creator_profiles set status = 'approved' where profile_id = $1`, [BEN])).rejects.toThrow(DENIED);
  });
  it("only lets approved creators change their public profile", async () => {
    expect((await as(BEN, `update public.creator_profiles set bio = 'hi' where profile_id = $1`, [BEN])).affectedRows).toBe(0);
    await as(ADA, `update public.creator_profiles set bio = 'I paint.' where profile_id = $1`, [ADA]);
    await expect(as(ADA, `update public.creator_profiles set handle = 'new-handle' where profile_id = $1`, [ADA])).rejects.toThrow(DENIED);
  });
  it("keeps handles unique and well formed", async () => {
    await expect(
      service(`insert into public.creator_profiles (profile_id, handle, public_name, pitch) values ($1, 'ada-draws', 'Dup', 'A pitch that is long enough.')`, [CAL]),
    ).rejects.toThrow(/unique|violates/i);
    await expect(
      service(`insert into public.creator_profiles (profile_id, handle, public_name, pitch) values ($1, 'Bad Handle', 'X', 'A pitch that is long enough.')`, [CAL]),
    ).rejects.toThrow(/violates/i);
  });
  it("cannot make you an admin", async () => {
    await expect(as(ADA, `update public.profiles set is_admin = true where id = $1`, [ADA])).rejects.toThrow(DENIED);
    expect((await as(ADA, `select is_admin from public.profiles`)).rows).toEqual([{ is_admin: false }]);
  });
});

describe("partner terms", () => {
  it("are recorded by the server only, and need the rights statement", async () => {
    await expect(
      as(BEN, `insert into public.partner_terms_acceptances (profile_id, terms_version, revenue_share, owns_or_licenses) values ($1, 'v1', 0.3, true)`, [BEN]),
    ).rejects.toThrow(DENIED);
    await expect(
      service(`insert into public.partner_terms_acceptances (profile_id, terms_version, revenue_share, owns_or_licenses) values ($1, 'v1', 0.3, false)`, [BEN]),
    ).rejects.toThrow(/violates/i);
    expect((await as(ADA, `select terms_version from public.partner_terms_acceptances`)).rows).toEqual([{ terms_version: "v1" }]);
    expect((await as(BEN, `select 1 from public.partner_terms_acceptances`)).rows).toHaveLength(0);
  });
});

describe("submissions and checks", () => {
  it("are visible to their creator only, and writable by nobody but the server", async () => {
    const id = await sub(styleAda, ADA, acceptanceAda, 1);
    await service(`insert into public.style_checks (submission_id, name, status, summary) values ($1, 'manifest', 'passed', 'ok')`, [id]);
    expect((await as(ADA, `select status from public.style_submissions`)).rows).toEqual([{ status: "uploading" }]);
    expect((await as(ADA, `select name from public.style_checks`)).rows).toEqual([{ name: "manifest" }]);
    expect((await as(DEE, `select 1 from public.style_submissions`)).rows).toHaveLength(0);
    expect((await as(DEE, `select 1 from public.style_checks`)).rows).toHaveLength(0);
    await expect(as(ADA, `update public.style_submissions set status = 'approved' where id = $1`, [id])).rejects.toThrow(DENIED);
    await expect(as(ADA, `insert into public.style_checks (submission_id, name, status) values ($1, 'build', 'passed')`, [id])).rejects.toThrow(DENIED);
  });
  it("hides the worker's lease and the archive location from creators", async () => {
    await expect(as(ADA, `select locked_by from public.style_submissions`)).rejects.toThrow(DENIED);
    await expect(as(ADA, `select archive_path from public.style_submissions`)).rejects.toThrow(DENIED);
  });
  it("has one check of each kind per submission", async () => {
    const id = (await service<{ id: string }>(`select id from public.style_submissions limit 1`)).rows[0]!.id;
    await expect(service(`insert into public.style_checks (submission_id, name, status) values ($1, 'manifest', 'failed')`, [id])).rejects.toThrow(/unique|violates/i);
  });
});

describe("claim_style_submission", () => {
  it("hands each queued submission to one worker, oldest first, and counts the try", async () => {
    await service(`delete from public.style_submissions`);
    const first = await sub(styleAda, ADA, acceptanceAda, 1);
    const second = await sub(styleAda, ADA, acceptanceAda, 2);
    await service(`update public.style_submissions set status = 'queued' where id in ($1, $2)`, [first, second]);
    const a = await service<{ id: string; status: string; attempts: number }>(`select * from public.claim_style_submission('w1')`);
    const b = await service<{ id: string }>(`select * from public.claim_style_submission('w2')`);
    expect(a.rows).toHaveLength(1);
    expect(a.rows[0]).toMatchObject({ id: first, status: "checking", attempts: 1 });
    expect(b.rows[0]!.id).toBe(second);
    expect((await service(`select * from public.claim_style_submission('w3')`)).rows).toHaveLength(0);
  });
  it("only lets the service role claim", async () => {
    await expect(as(ADA, `select * from public.claim_style_submission('w')`)).rejects.toThrow(DENIED);
  });
  it("puts a submission back when its worker went quiet, and gives up after the last try", async () => {
    const id = (await service<{ id: string }>(`select id from public.style_submissions where attempts = 1`)).rows[0]!.id;
    await service(`update public.style_submissions set heartbeat_at = now() - interval '1 hour' where id = $1`, [id]);
    const again = await service<{ id: string; attempts: number }>(`select * from public.claim_style_submission('w9', 900, 2)`);
    expect(again.rows[0]).toMatchObject({ id, attempts: 2 });
    await service(`update public.style_submissions set heartbeat_at = now() - interval '1 hour' where id = $1`, [id]);
    await service(`select * from public.claim_style_submission('w9', 900, 2)`);
    expect((await service(`select status, error from public.style_submissions where id = $1`, [id])).rows[0]).toMatchObject({
      status: "failed",
      error: expect.stringContaining("gave up"),
    });
  });
});

describe("views claims", () => {
  it("are stored only with a verification, and shown publicly only then", async () => {
    await expect(service(`update public.styles set views_claimed = 1000 where id = $1`, [styleAda])).rejects.toThrow(/violates/i);
    expect((await anon(`select views_claimed, views_verified from public.style_pages where slug = 'ada-diorama'`)).rows).toEqual([{ views_claimed: null, views_verified: false }]);
    await service(`update public.styles set views_claimed = 1000, views_verified = true where id = $1`, [styleAda]);
    expect((await anon(`select views_claimed from public.style_pages where slug = 'ada-diorama'`)).rows).toEqual([{ views_claimed: 1000 }]);
    expect((await anon(`select views_claimed from public.style_gallery where slug = 'ada-diorama'`)).rows).toEqual([{ views_claimed: 1000 }]);
    await service(`update public.styles set views_claimed = null, views_verified = false where id = $1`, [styleAda]);
    expect((await anon(`select views_claimed from public.style_pages where slug = 'ada-diorama'`)).rows).toEqual([{ views_claimed: null }]);
  });
  it("keep proofs private to the creator, who cannot verify them", async () => {
    const id = (await service<{ id: string }>(
      `insert into public.style_view_proofs (style_id, creator_id, claimed_views, evidence_url) values ($1, $2, 5000, 'https://example.com/insights') returning id`,
      [styleAda, ADA],
    )).rows[0]!.id;
    expect((await as(ADA, `select status from public.style_view_proofs`)).rows).toEqual([{ status: "pending" }]);
    expect((await as(DEE, `select 1 from public.style_view_proofs`)).rows).toHaveLength(0);
    await expect(as(ADA, `update public.style_view_proofs set status = 'verified' where id = $1`, [id])).rejects.toThrow(DENIED);
    await expect(as(ADA, `insert into public.style_view_proofs (style_id, creator_id, claimed_views, evidence_url) values ($1, $2, 9, 'https://x.example.com')`, [styleAda, ADA])).rejects.toThrow(DENIED);
    await expect(service(`insert into public.style_view_proofs (style_id, creator_id, claimed_views) values ($1, $2, 5)`, [styleAda, ADA])).rejects.toThrow(/violates/i);
  });
});

describe("the public style page", () => {
  it("shows the creator's profile, and no drafts", async () => {
    await db.exec(`insert into public.styles (slug, name, kind, status, creator_id) values ('ada-draft', 'Ada Draft', '2d', 'draft', '${ADA}')`);
    const r = await anon(`select slug, creator_handle, creator_name, creator_bio, creator_links from public.style_pages order by slug`);
    expect(r.rows.map((x) => x.slug)).toEqual(["ada-diorama", "dee-clay"]);
    expect(r.rows[0]).toMatchObject({ creator_handle: "ada-draws", creator_name: "Ada Draws", creator_bio: "I paint.", creator_links: [] });
  });
  it("counts only finished videos, from every customer", async () => {
    await db.exec(`
      insert into public.projects (workspace_id, created_by, title, format, style_version_id, status)
      select w.id, '${CAL}', 'T' || n, 'story', '${versionAda}', st
      from public.workspaces w, (values (1, 'ready'), (2, 'posted'), (3, 'draft'), (4, 'rendering')) as v(n, st)
      where w.created_by = '${CAL}';
    `);
    expect((await anon(`select videos from public.style_pages where slug = 'ada-diorama'`)).rows).toEqual([{ videos: 2 }]);
    expect((await anon(`select videos from public.style_pages where slug = 'dee-clay'`)).rows).toEqual([{ videos: 0 }]);
  });
});

describe("the creator dashboard's videos", () => {
  it("lists only finished videos in your styles, with nothing about their owner", async () => {
    const mine = await as(ADA, `select * from public.creator_style_videos`);
    expect(mine.rows).toHaveLength(2);
    expect(Object.keys(mine.rows[0]!).sort()).toEqual(["created_at", "earned_cents", "format", "length_s", "status", "style_id", "style_name", "video_id"]);
    expect((await as(DEE, `select 1 from public.creator_style_videos`)).rows).toHaveLength(0);
    expect((await as(CAL, `select 1 from public.creator_style_videos`)).rows).toHaveLength(0);
    await expect(anon(`select 1 from public.creator_style_videos`)).rejects.toThrow(DENIED);
  });
});

describe("earnings", () => {
  const charge = (profile: string, project: string, delta: number, reason = "render") =>
    service(`insert into public.credit_ledger (profile_id, delta, reason, project_id) values ($1, $2, $3, $4)`, [profile, delta, reason, project]);
  const earnings = (creator: string) =>
    service<{ amount_cents: number; credits: number }>(`select amount_cents, credits from public.style_earnings where creator_id = $1 order by created_at, amount_cents`, [creator]).then((r) => r.rows);
  let projectA: string;
  let projectOwn: string;

  beforeAll(async () => {
    projectA = (await service<{ id: string }>(`select id from public.projects where title = 'T1'`)).rows[0]!.id;
    await db.exec(`
      insert into public.workspaces (name, created_by) values ('Ada ws2', '${ADA}');
    `);
    const ws = (await service<{ id: string }>(`select id from public.workspaces where name = 'Ada ws2'`)).rows[0]!.id;
    projectOwn = (await service<{ id: string }>(
      `insert into public.projects (workspace_id, created_by, title, format, style_version_id, status) values ($1, $2, 'Own', 'story', $3, 'ready') returning id`,
      [ws, ADA, versionAda],
    )).rows[0]!.id;
    await service(`insert into public.credit_ledger (profile_id, delta, reason) values ($1, 100, 'top-up'), ($2, 100, 'promo')`, [CAL, ADA]);
  });

  it("refuses to accrue without a credit value, and only for the service role", async () => {
    await expect(service(`select public.accrue_style_earnings(0)`)).rejects.toThrow(/positive/);
    await expect(as(ADA, `select public.accrue_style_earnings(10)`)).rejects.toThrow(DENIED);
  });

  it("gives the creator their share of what customers spent, once", async () => {
    await charge(CAL, projectA, -10);
    expect((await service<{ n: number }>(`select public.accrue_style_earnings(25) as n`)).rows[0]!.n).toBe(1);
    expect(await earnings(ADA)).toEqual([{ amount_cents: 75, credits: 10 }]); // 10 credits x 25c x 30%
    expect((await service<{ n: number }>(`select public.accrue_style_earnings(25) as n`)).rows[0]!.n).toBe(0);
    expect(await earnings(ADA)).toHaveLength(1);
  });

  it("does not pay a creator for their own projects (free credits cannot become payouts)", async () => {
    await charge(ADA, projectOwn, -20, "render");
    await service(`select public.accrue_style_earnings(25)`);
    expect(await earnings(ADA)).toHaveLength(1);
  });

  it("takes money back when credits are refunded", async () => {
    await charge(CAL, projectA, 4, "refund");
    await service(`select public.accrue_style_earnings(25)`);
    expect((await earnings(ADA)).map((e) => e.amount_cents).sort((a, b) => a - b)).toEqual([-30, 75]);
  });

  it("shows creators their own earnings only, and the amount on each video", async () => {
    expect((await as(ADA, `select amount_cents from public.style_earnings order by amount_cents`)).rows).toEqual([{ amount_cents: -30 }, { amount_cents: 75 }]);
    expect((await as(DEE, `select 1 from public.style_earnings`)).rows).toHaveLength(0);
    expect((await as(ADA, `select earned_cents from public.creator_style_videos where video_id = $1`, [projectA])).rows).toEqual([{ earned_cents: 45 }]);
  });
});

describe("payouts", () => {
  const payout = (creator: string, period: string, min = 1000) =>
    service<{ id: string; amount_cents: number; status: string }>(`select * from public.create_creator_payout($1, $2, $3)`, [creator, period, min]);

  it("carries earnings below the minimum over to the next month", async () => {
    expect((await payout(ADA, "2099-01-01")).rows).toHaveLength(0);
    expect((await service(`select 1 from public.style_earnings where creator_id = $1 and payout_id is not null`, [ADA])).rows).toHaveLength(0);
  });

  it("locks the unpaid earnings of that month into one payout, and never twice", async () => {
    const first = await payout(ADA, "2099-01-01", 1);
    expect(first.rows).toEqual([expect.objectContaining({ amount_cents: 45, status: "pending" })]);
    const again = await payout(ADA, "2099-01-01", 1);
    expect(again.rows[0]!.id).toBe(first.rows[0]!.id);
    expect((await service(`select 1 from public.creator_payouts where creator_id = $1`, [ADA])).rows).toHaveLength(1);
    expect((await service(`select 1 from public.style_earnings where payout_id = $1`, [first.rows[0]!.id])).rows).toHaveLength(2);
  });

  it("leaves later earnings for later months", async () => {
    const proj = (await service<{ id: string }>(`select id from public.projects where title = 'T2'`)).rows[0]!.id;
    await service(`insert into public.credit_ledger (profile_id, delta, reason, project_id) values ($1, -40, 'render', $2)`, [CAL, proj]);
    await service(`select public.accrue_style_earnings(25)`);
    expect((await payout(ADA, "2099-01-01", 1)).rows[0]!.amount_cents).toBe(45); // the January payout is already made
    const feb = await payout(ADA, "2099-02-01", 1);
    expect(feb.rows[0]!.amount_cents).toBe(300); // 40 x 25c x 30%
  });

  it("marks the payout and its earnings paid together", async () => {
    const id = (await service<{ id: string }>(`select id from public.creator_payouts where period = '2099-02-01'`)).rows[0]!.id;
    await service(`select public.finish_creator_payout($1, 'tr_123')`, [id]);
    expect((await service(`select status, stripe_transfer_id from public.creator_payouts where id = $1`, [id])).rows).toEqual([{ status: "paid", stripe_transfer_id: "tr_123" }]);
    expect((await service(`select distinct status from public.style_earnings where payout_id = $1`, [id])).rows).toEqual([{ status: "paid" }]);
  });

  it("lets creators read their payouts and payout account, not other people's, and never write them", async () => {
    await service(`insert into public.creator_payout_accounts (profile_id, stripe_account_id) values ($1, 'acct_123')`, [ADA]);
    expect((await as(ADA, `select stripe_account_id from public.creator_payout_accounts`).catch((e) => ({ rows: [String(e)] }))).rows[0]).toMatch(/permission denied/i);
    expect((await as(ADA, `select payouts_enabled from public.creator_payout_accounts`)).rows).toEqual([{ payouts_enabled: false }]);
    expect((await as(ADA, `select amount_cents from public.creator_payouts order by period`)).rows).toEqual([{ amount_cents: 45 }, { amount_cents: 300 }]);
    expect((await as(DEE, `select 1 from public.creator_payouts`)).rows).toHaveLength(0);
    await expect(as(ADA, `update public.creator_payouts set amount_cents = 99999`)).rejects.toThrow(DENIED);
    await expect(as(ADA, `insert into public.creator_payout_accounts (profile_id, stripe_account_id) values ($1, 'acct_evil')`, [DEE])).rejects.toThrow(DENIED);
  });
});

describe("the earnings summary and the payout run's worklist", () => {
  it("shows each creator their own styles' totals, refunds taken off", async () => {
    const r = await as(ADA, `select style_name, videos, credits, accrued_cents, paid_cents, month_cents from public.creator_earnings_by_style order by style_name`);
    expect(r.rows).toEqual([
      { style_name: "Ada Diorama", videos: 2, credits: 46, accrued_cents: 45, paid_cents: 300, month_cents: 345 },
      { style_name: "Ada Draft", videos: 0, credits: 0, accrued_cents: 0, paid_cents: 0, month_cents: 0 }, // styles with no earnings still show
    ]);
    // Dee has a style but no earnings: one row of zeros, and nothing of Ada's.
    expect((await as(DEE, `select style_name, videos, accrued_cents from public.creator_earnings_by_style`)).rows).toEqual([
      { style_name: "Dee Clay", videos: 0, accrued_cents: 0 },
    ]);
    expect((await as(CAL, `select 1 from public.creator_earnings_by_style`)).rows).toHaveLength(0);
    await expect(anon(`select 1 from public.creator_earnings_by_style`)).rejects.toThrow(DENIED);
  });

  it("lists creators who are owed money or have an unpaid payout, for the service role only", async () => {
    expect((await service<{ creators_owed: string }>(`select * from public.creators_owed()`)).rows).toEqual([{ creators_owed: ADA }]); // January's payout is still pending
    await expect(as(ADA, `select * from public.creators_owed()`)).rejects.toThrow(DENIED);
  });
});

describe("buckets", () => {
  it("has two private buckets and one public", async () => {
    const r = await db.query<{ id: string; public: boolean }>(`select id, public from storage.buckets where id in ('style-submissions','creator-proofs','style-previews') order by id`);
    expect(r.rows).toEqual([
      { id: "creator-proofs", public: false },
      { id: "style-previews", public: true },
      { id: "style-submissions", public: false },
    ]);
  });
});
