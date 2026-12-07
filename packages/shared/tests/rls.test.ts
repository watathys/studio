import { beforeAll, describe, expect, it } from "vitest";
import { createDb, sqlAs, type Db } from "./harness";

const A = "00000000-0000-4000-8000-00000000000a"; // workspace owner
const B = "00000000-0000-4000-8000-00000000000b"; // editor in A's workspace
const C = "00000000-0000-4000-8000-00000000000c"; // outsider

let db: Db;
let wsA: string;
let project: string;
let styleLive: string;

const as = (uid: string, sql: string, params: unknown[] = []) => sqlAs(db, "authenticated", uid, sql, params);
const anon = (sql: string, params: unknown[] = []) => sqlAs(db, "anon", null, sql, params);
const service = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => sqlAs<T>(db, "service_role", null, sql, params);
const DENIED = /permission denied|row-level security|violates/i;

beforeAll(async () => {
  db = await createDb();
  await db.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${A}', 'a@example.com', '{"full_name":"Ada"}'),
      ('${B}', 'b@example.com', '{}'),
      ('${C}', 'c@example.com', '{}');
  `);
  wsA = (await db.query<{ workspace_id: string }>(
    `select workspace_id from public.workspace_members where profile_id = '${A}'`,
  )).rows[0]!.workspace_id;

  await as(A, `insert into public.workspace_members (workspace_id, profile_id, role) values ($1, $2, 'editor')`, [wsA, B]);
  project = (await as(
    A,
    `insert into public.projects (workspace_id, title, format) values ($1, 'First', 'story') returning id`,
    [wsA],
  )).rows[0]!.id as string;

  await db.exec(`
    insert into public.styles (slug, name, kind, status, creator_id) values
      ('live-one', 'Live One', '2d', 'live', '${A}'),
      ('draft-b',  'Draft B',  '3d', 'draft', '${B}');
  `);
  styleLive = (await db.query<{ id: string }>(`select id from public.styles where slug = 'live-one'`)).rows[0]!.id;
}, 60_000);

describe("signup", () => {
  it("creates a profile and an owned personal workspace", async () => {
    const p = await db.query(`select display_name, plan, credits from public.profiles where id = '${A}'`);
    expect(p.rows[0]).toEqual({ display_name: "Ada", plan: "free", credits: 0 });
    const m = await db.query(`select role from public.workspace_members where profile_id = '${A}'`);
    expect(m.rows).toEqual([{ role: "owner" }]);
  });
});

describe("profiles", () => {
  it("only shows your own row", async () => {
    expect((await as(A, `select id from public.profiles`)).rows).toEqual([{ id: A }]);
  });
  it("lets you rename yourself but not change plan or credits", async () => {
    await as(A, `update public.profiles set display_name = 'Ada L' where id = $1`, [A]);
    await expect(as(A, `update public.profiles set credits = 999 where id = $1`, [A])).rejects.toThrow(DENIED);
    await expect(as(A, `update public.profiles set plan = 'agency' where id = $1`, [A])).rejects.toThrow(DENIED);
  });
  it("shows names of workspace mates only through workspace_people", async () => {
    const people = await as(B, `select profile_id from public.workspace_people where workspace_id = $1`, [wsA]);
    expect(people.rows.map((r) => r.profile_id).sort()).toEqual([A, B]);
    expect((await as(C, `select 1 from public.workspace_people where workspace_id = $1`, [wsA])).rows).toEqual([]);
  });
});

describe("workspaces", () => {
  it("hides workspaces and members from outsiders", async () => {
    expect((await as(C, `select 1 from public.workspaces where id = $1`, [wsA])).rows).toEqual([]);
    expect((await as(C, `select 1 from public.workspace_members where workspace_id = $1`, [wsA])).rows).toEqual([]);
  });
  it("lets only owners add members", async () => {
    await expect(
      as(B, `insert into public.workspace_members (workspace_id, profile_id, role) values ($1, $2, 'editor')`, [wsA, C]),
    ).rejects.toThrow(DENIED);
  });
  it("lets a user create a workspace and become its owner", async () => {
    const r = await as(C, `insert into public.workspaces (name, created_by) values ('Agency', $1) returning id`, [C]);
    const role = await as(C, `select role from public.workspace_members where workspace_id = $1`, [r.rows[0]!.id]);
    expect(role.rows).toEqual([{ role: "owner" }]);
  });
});

describe("projects and pipeline data", () => {
  it("isolates projects by workspace", async () => {
    expect((await as(A, `select id from public.projects`)).rows).toHaveLength(1);
    expect((await as(B, `select id from public.projects`)).rows).toHaveLength(1);
    expect((await as(C, `select id from public.projects`)).rows).toHaveLength(0);
  });
  it("rejects creating a project in someone else's workspace", async () => {
    await expect(
      as(C, `insert into public.projects (workspace_id, title, format) values ($1, 'Sneaky', 'story')`, [wsA]),
    ).rejects.toThrow(DENIED);
  });
  it("lets editors write hooks, and hides them from outsiders", async () => {
    await as(
      B,
      `insert into public.hooks (project_id, letter, formula, spoken) values ($1, 'A', 'f', 'Hello')`,
      [project],
    );
    expect((await as(A, `select 1 from public.hooks`)).rows).toHaveLength(1);
    expect((await as(C, `select 1 from public.hooks`)).rows).toHaveLength(0);
    await expect(
      as(C, `insert into public.hooks (project_id, letter, formula, spoken) values ($1, 'B', 'f', 'x')`, [project]),
    ).rejects.toThrow(DENIED);
  });
  it("only lets owners delete projects", async () => {
    const del = await as(B, `delete from public.projects where id = $1`, [project]);
    expect(del.affectedRows).toBe(0);
  });
  it("blocks users from writing machine-made tables", async () => {
    await expect(
      as(A, `insert into public.jobs (project_id, type) values ($1, 'script')`, [project]),
    ).rejects.toThrow(DENIED);
  });
  it("lets the service role write jobs that members can then read", async () => {
    await service(`insert into public.jobs (project_id, type) values ($1, 'script')`, [project]);
    await service(`update public.jobs set status = 'running', attempts = attempts + 1 where project_id = $1`, [project]);
    expect((await as(B, `select status, attempts from public.jobs`)).rows).toEqual([{ status: "running", attempts: 1 }]);
    expect((await as(C, `select 1 from public.jobs`)).rows).toHaveLength(0);
  });
  it("lets members add revision notes against renders", async () => {
    await service(`insert into public.shot_lists (project_id, version, json) values ($1, 1, '{}')`, [project]);
    const render = (await service(
      `insert into public.renders (project_id, shot_list_version, kind) values ($1, 1, 'draft') returning id`,
      [project],
    )).rows[0]!.id as string;
    await as(B, `insert into public.revision_notes (render_id, frame, x, y, shot_id, note) values ($1, 10, 0.5, 0.5, 's1', 'brighter')`, [render]);
    expect((await as(A, `select created_by from public.revision_notes`)).rows).toEqual([{ created_by: B }]);
    await expect(
      as(C, `insert into public.revision_notes (render_id, frame, x, y, shot_id, note) values ($1, 1, 0.1, 0.1, 's1', 'x')`, [render]),
    ).rejects.toThrow(DENIED);
  });
});

describe("review notes", () => {
  let render: string;
  const note = (kind: string) =>
    `insert into public.revision_notes (render_id, frame, x, y, shot_id, note, kind) values ('${render}', 90, 0.5, 0.5, 'b3', 'Remake this shot.', '${kind}') returning id`;

  it("keeps pins and whole-shot notes apart", async () => {
    await service(`insert into public.shot_lists (project_id, version, json) values ($1, 7, '{}')`, [project]);
    render = (await service(`insert into public.renders (project_id, shot_list_version, kind, hook_letter) values ($1, 7, 'draft', 'A') returning id`, [project])).rows[0]!.id as string;
    await as(B, `insert into public.revision_notes (render_id, frame, x, y, shot_id, note) values ($1, 3, 0.2, 0.3, 's1', 'a pin')`, [render]);
    await as(B, note("shot"));
    const kinds = (await as(A, `select kind from public.revision_notes where render_id = $1 order by created_at, kind`, [render])).rows.map((r) => r.kind);
    expect(kinds.sort()).toEqual(["pin", "shot"]);
    await expect(as(B, note("sticker"))).rejects.toThrow(DENIED);
  });
  it("lets members delete their workspace's notes, and nobody else", async () => {
    const id = (await as(B, note("shot"))).rows[0]!.id as string;
    expect((await as(C, `delete from public.revision_notes where id = $1`, [id])).affectedRows).toBe(0);
    expect((await as(A, `delete from public.revision_notes where id = $1`, [id])).affectedRows).toBe(1);
    expect((await as(C, `select 1 from public.revision_notes`)).rows).toHaveLength(0);
  });
  it("lets the service role mark notes applied, which members can read but not forge as a job", async () => {
    const id = (await as(B, note("pin"))).rows[0]!.id as string;
    await service(`update public.revision_notes set status = 'applied' where id = $1`, [id]);
    expect((await as(B, `select status from public.revision_notes where id = $1`, [id])).rows).toEqual([{ status: "applied" }]);
    await expect(as(B, `insert into public.jobs (project_id, type) values ($1, 'revise')`, [project])).rejects.toThrow(DENIED);
    await service(`insert into public.jobs (project_id, type, payload) values ($1, 'revise', '{"shot_list_version":7,"note_ids":[]}')`, [project]);
    expect((await as(B, `select type from public.jobs where type = 'revise'`)).rows).toEqual([{ type: "revise" }]);
  });
});

describe("styles", () => {
  it("shows anonymous visitors only live styles", async () => {
    const r = await anon(`select slug from public.styles`);
    expect(r.rows).toEqual([{ slug: "live-one" }]);
  });
  it("keeps drafts private to their creator", async () => {
    expect((await as(B, `select slug from public.styles order by slug`)).rows.map((r) => r.slug)).toEqual(["draft-b", "live-one"]);
    expect((await as(A, `select slug from public.styles order by slug`)).rows.map((r) => r.slug)).toEqual(["live-one"]);
  });
  it("refuses select * (revenue_share is private) but allows explicit columns", async () => {
    await expect(anon(`select * from public.styles`)).rejects.toThrow(/permission denied/i);
  });
  it("feeds the public gallery with the creator's name", async () => {
    const r = await anon(`select name, creator from public.style_gallery`);
    expect(r.rows).toEqual([{ name: "Live One", creator: "Ada L" }]);
  });
  it("lets creators rename a style but never publish it, claim views or change revenue share", async () => {
    await as(B, `update public.styles set name = 'Draft B2' where slug = 'draft-b'`);
    for (const set of ["status = 'live'", "status = 'review'", "revenue_share = 1", "views_claimed = 5", "views_verified = true", "preview_url = 'https://x.example.com/a.mp4'", "slug = 'other'"]) {
      await expect(as(B, `update public.styles set ${set} where slug = 'draft-b'`), set).rejects.toThrow(DENIED);
    }
    await db.exec(`update public.styles set name = 'Draft B' where slug = 'draft-b'`);
  });
  it("only lets the server create styles", async () => {
    await expect(as(C, `insert into public.styles (slug, name, kind, creator_id) values ('mine', 'Mine', '2d', $1)`, [C])).rejects.toThrow(DENIED);
  });
  it("keeps style versions private to the creator", async () => {
    await db.exec(`insert into public.style_versions (style_id, version) values ('${styleLive}', 1)`);
    expect((await as(A, `select 1 from public.style_versions`)).rows).toHaveLength(1);
    expect((await as(B, `select 1 from public.style_versions`)).rows).toHaveLength(0);
    expect((await anon(`select 1 from public.style_versions`).catch(() => ({ rows: [] }))).rows).toHaveLength(0);
  });
  it("only lets projects use live (or own) style versions", async () => {
    const draftStyle = (await db.query<{ id: string }>(`select id from public.styles where slug = 'draft-b'`)).rows[0]!.id;
    const draftVersion = (await db.query<{ id: string }>(
      `insert into public.style_versions (style_id, version) values ($1, 1) returning id`,
      [draftStyle],
    )).rows[0]!.id;
    await expect(
      as(A, `insert into public.projects (workspace_id, title, format, style_version_id) values ($1, 'x', 'story', $2)`, [wsA, draftVersion]),
    ).rejects.toThrow(DENIED);
    const liveVersion = (await db.query<{ id: string }>(`select id from public.style_versions where style_id = $1`, [styleLive])).rows[0]!.id;
    await as(B, `insert into public.projects (workspace_id, title, format, style_version_id) values ($1, 'ok', 'story', $2)`, [wsA, liveVersion]);
  });
});

describe("credits and secrets", () => {
  it("keeps profile credits in sync with the ledger and blocks overspending", async () => {
    await service(`insert into public.credit_ledger (profile_id, delta, reason) values ($1, 10, 'top-up')`, [A]);
    expect((await as(A, `select credits from public.profiles`)).rows).toEqual([{ credits: 10 }]);
    await expect(
      service(`insert into public.credit_ledger (profile_id, delta, reason) values ($1, -11, 'render')`, [A]),
    ).rejects.toThrow(/credits/i);
    expect((await as(A, `select credits from public.profiles`)).rows).toEqual([{ credits: 10 }]);
  });
  it("lets users read only their own ledger and never write it", async () => {
    expect((await as(A, `select 1 from public.credit_ledger`)).rows).toHaveLength(1);
    expect((await as(B, `select 1 from public.credit_ledger`)).rows).toHaveLength(0);
    await expect(
      as(A, `insert into public.credit_ledger (profile_id, delta, reason) values ($1, 1000, 'free money')`, [A]),
    ).rejects.toThrow(DENIED);
  });
  it("never exposes social tokens to the browser", async () => {
    await expect(as(A, `select * from public.social_account_tokens`)).rejects.toThrow(/permission denied/i);
    await expect(anon(`select * from public.social_account_tokens`)).rejects.toThrow(/permission denied/i);
  });
});

describe("sound library", () => {
  beforeAll(async () => {
    await db.exec(`
      insert into public.sfx_assets (id, name, tags, duration, license, source, path)
        values ('door-chime', 'Door chime', '{door,chime}', 1.2, 'cc0', 'test', 'sfx/door-chime.wav');
      insert into public.music_tracks (id, mood, bpm, loopable, path)
        values ('warm-loop', 'warm', 92, true, 'music/warm-loop.wav');
    `);
  });
  it("lets signed-in users read it and nobody else", async () => {
    expect((await as(C, `select id from public.sfx_assets`)).rows).toEqual([{ id: "door-chime" }]);
    expect((await as(C, `select id from public.music_tracks`)).rows).toEqual([{ id: "warm-loop" }]);
    await expect(anon(`select id from public.sfx_assets`)).rejects.toThrow(/permission denied/i);
    await expect(anon(`select id from public.music_tracks`)).rejects.toThrow(/permission denied/i);
  });
  it("is writable only by the service role", async () => {
    await expect(
      as(A, `insert into public.sfx_assets (id, name, tags, duration, license, source, path) values ('x', 'x', '{}', 1, 'cc0', 's', 'p')`),
    ).rejects.toThrow(DENIED);
    await expect(as(A, `update public.music_tracks set bpm = 100`)).rejects.toThrow(DENIED);
    await expect(as(A, `delete from public.sfx_assets`)).rejects.toThrow(DENIED);
    await service(`insert into public.sfx_assets (id, name, tags, duration, license, source, path) values ('stamp-thud', 'Stamp', '{stamp}', 0.4, 'generated', 's', 'p')`);
  });
  it("refuses ids that are not catalog ids and licenses it does not know", async () => {
    await expect(
      service(`insert into public.sfx_assets (id, name, tags, duration, license, source, path) values ('Bad Id', 'x', '{}', 1, 'cc0', 's', 'p')`),
    ).rejects.toThrow(DENIED);
    await expect(
      service(`insert into public.sfx_assets (id, name, tags, duration, license, source, path) values ('ok-id', 'x', '{}', 1, 'stolen', 's', 'p')`),
    ).rejects.toThrow(DENIED);
  });
});

describe("render job queue", () => {
  const addJob = async (type: string, payload: object) =>
    (await service(`insert into public.jobs (project_id, type, payload) values ($1, $2, $3::jsonb) returning id`, [project, type, JSON.stringify(payload)])).rows[0]!.id as string;
  const claim = async (worker = "w1", types = ["render", "qa"], kinds = ["2d", "3d"], stale = 180) =>
    (await service<{ id: string; status: string; attempts: number; locked_by: string }>(`select * from public.claim_job($1, $2, $3, $4)`, [worker, types, kinds, stale])).rows;

  it("hands each queued job to one worker, stills first, finals last, oldest first", async () => {
    await service(`delete from public.jobs`);
    const final = await addJob("render", { kind: "final" });
    const draft1 = await addJob("render", { kind: "draft" });
    const draft2 = await addJob("render", { kind: "draft" });
    const stills = await addJob("render", { kind: "stills" });
    await addJob("voice", {}); // not a worker job

    const order = [];
    for (let i = 0; i < 5; i++) {
      const [row] = await claim(`w${i}`);
      if (row) order.push(row.id);
    }
    expect(order).toEqual([stills, draft1, draft2, final]);
    expect(await claim("w9")).toEqual([]); // nothing left, and the voice job is never taken
  });

  it("marks the job running, counts the attempt and records who has it", async () => {
    await service(`delete from public.jobs`);
    const id = await addJob("render", { kind: "draft" });
    const [row] = await claim("mac-1");
    expect(row).toMatchObject({ id, status: "running", attempts: 1, locked_by: "mac-1" });
    const hb = await service<{ heartbeat_at: string | null; started_at: string | null }>(`select heartbeat_at, started_at from public.jobs where id = $1`, [id]);
    expect(hb.rows[0]!.heartbeat_at).not.toBeNull();
    expect(hb.rows[0]!.started_at).not.toBeNull();
  });

  it("only gives a GPU worker the style kinds it asked for", async () => {
    await service(`delete from public.jobs`);
    const two = await addJob("render", { kind: "draft", style_kind: "2d" });
    const three = await addJob("render", { kind: "draft", style_kind: "3d" });
    const plain = await addJob("render", { kind: "draft" }); // no style_kind: treated as 3d
    expect((await claim("gpu", ["render"], ["3d"])).map((r) => r.id)).toEqual([three]);
    expect((await claim("gpu", ["render"], ["3d"])).map((r) => r.id)).toEqual([plain]);
    expect(await claim("gpu", ["render"], ["3d"])).toEqual([]);
    expect((await claim("cpu", ["render"], ["2d"])).map((r) => r.id)).toEqual([two]);
  });

  it("puts a job back in the queue when its worker stops answering, and gives up after 3 tries", async () => {
    await service(`delete from public.jobs`);
    const id = await addJob("render", { kind: "draft" });
    for (let attempt = 1; attempt <= 3; attempt++) {
      const [row] = await claim(`w${attempt}`);
      expect(row).toMatchObject({ id, attempts: attempt });
      // A live worker keeps its job: nobody else gets it.
      expect(await claim("other")).toEqual([]);
      await service(`update public.jobs set heartbeat_at = now() - interval '10 minutes' where id = $1`, [id]);
    }
    expect(await claim("w4")).toEqual([]);
    const done = await service<{ status: string; result: { error: string } }>(`select status, result from public.jobs where id = $1`, [id]);
    expect(done.rows[0]!.status).toBe("failed");
    expect(done.rows[0]!.result.error).toMatch(/stopped answering/);
  });

  it("uses SKIP LOCKED, and only the service role may call it", async () => {
    const def = await db.query<{ def: string }>(`select pg_get_functiondef('public.claim_job(text, text[], text[], integer, integer)'::regprocedure) as def`);
    expect(def.rows[0]!.def).toMatch(/for update skip locked/i);
    await expect(as(A, `select * from public.claim_job('x', array['render'])`)).rejects.toThrow(DENIED);
    await expect(anon(`select * from public.claim_job('x', array['render'])`)).rejects.toThrow(DENIED);
  });
});

describe("render shots, clip cache and push subscriptions", () => {
  let jobId: string;
  beforeAll(async () => {
    jobId = (await service(`insert into public.jobs (project_id, type) values ($1, 'render') returning id`, [project])).rows[0]!.id as string;
    await service(`insert into public.render_shots (job_id, project_id, shot_id, position, clip_key) values ($1, $2, 'b1', 0, $3)`, [jobId, project, "a".repeat(64)]);
    await service(`insert into public.shot_clips (key, path, frames, bytes) values ($1, 'shot-cache/aa/x.mp4', 30, 1000)`, ["a".repeat(64)]);
    await service(`insert into public.push_subscriptions (profile_id, endpoint, p256dh, auth) values ($1, 'https://push.example/abc', 'k', 'a')`, [A]);
  });

  it("shows render shots to members of the project only, and never lets them write", async () => {
    expect((await as(A, `select shot_id from public.render_shots`)).rows).toEqual([{ shot_id: "b1" }]);
    expect((await as(B, `select shot_id from public.render_shots`)).rows).toHaveLength(1);
    expect((await as(C, `select shot_id from public.render_shots`)).rows).toHaveLength(0);
    await expect(anon(`select 1 from public.render_shots`)).rejects.toThrow(/permission denied/i);
    await expect(as(A, `update public.render_shots set status = 'done'`)).rejects.toThrow(DENIED);
  });

  it("keeps the clip cache away from browsers", async () => {
    await expect(as(A, `select * from public.shot_clips`)).rejects.toThrow(/permission denied/i);
    await expect(anon(`select * from public.shot_clips`)).rejects.toThrow(/permission denied/i);
  });

  it("lets users see only their own push subscriptions, never the keys", async () => {
    expect((await as(A, `select id from public.push_subscriptions`)).rows).toHaveLength(1);
    expect((await as(C, `select id from public.push_subscriptions`)).rows).toHaveLength(0);
    await expect(as(A, `select p256dh, auth from public.push_subscriptions`)).rejects.toThrow(/permission denied/i);
    await expect(as(A, `insert into public.push_subscriptions (profile_id, endpoint, p256dh, auth) values ($1, 'https://push.example/zzz', 'k', 'a')`, [A])).rejects.toThrow(DENIED);
  });
});
