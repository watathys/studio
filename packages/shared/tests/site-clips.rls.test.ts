import { beforeAll, describe, expect, it } from "vitest";
import { createDb, sqlAs, type Db } from "./harness";

const A = "00000000-0000-4000-8000-0000000000e1";
let db: Db;
let brand = "";
const service = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => sqlAs<T>(db, "service_role", null, sql, params);
const clip = () => service<{ id: string }>(`insert into public.site_clips (brand_id, description, page_path, video_path, poster_path, width, height, seconds) values ($1, 'The search page', '/search', 'a.mp4', 'a.jpg', 1438, 900, 4.5) returning id`, [brand]);

beforeAll(async () => {
  db = await createDb();
  await db.exec(`insert into auth.users (id, email) values ('${A}', 'e@example.com')`);
  const ws = (await db.query<{ id: string }>(`select workspace_id as id from public.workspace_members where profile_id = '${A}'`)).rows[0]!.id;
  brand = (await db.query<{ id: string }>(`insert into public.brands (workspace_id, created_by, name, source_kind, source_url) values ($1, $2, 'B', 'website', 'https://b.test') returning id`, [ws, A])).rows[0]!.id;
}, 60_000);

describe("website clips and demo logins", () => {
  it("counts how often a clip is used", async () => {
    const id = (await clip()).rows[0]!.id;
    await service(`select public.count_site_clip_uses($1)`, [[id]]);
    expect((await service<{ uses: number }>(`select uses from public.site_clips where id = $1`, [id])).rows[0]!.uses).toBe(1);
  });

  it("keeps one login per brand, and only a plain id", async () => {
    const add = (id: string) => service(`insert into public.brand_logins (brand_id, login_id, login_url) values ($1, $2, 'https://b.test/login')`, [brand, id]);
    await expect(add("my password!")).rejects.toThrow(/login_id/);
    await add("CMIAG-NFWA");
    await expect(add("CMIAG-2")).rejects.toThrow(/duplicate/);
  });

  it("takes only purposes we know", async () => {
    await expect(service(`update public.brand_items set purpose = 'x'`)).resolves.toBeDefined(); // no rows yet
    const { rows } = await service<{ def: string }>(`select pg_get_constraintdef(oid) as def from pg_constraint where conname = 'brand_items_purpose_check'`);
    expect(rows[0]!.def).toContain("how_it_works");
  });

  it("is closed to browsers, the brand's own members included", async () => {
    await clip();
    for (const role of ["anon", "authenticated"] as const) {
      for (const table of ["site_clips", "brand_logins"]) await expect(sqlAs(db, role, A, `select 1 from public.${table}`)).rejects.toThrow(/permission denied/);
      await expect(sqlAs(db, role, A, `select public.count_site_clip_uses('{}')`)).rejects.toThrow(/permission denied/);
    }
  });
});
