import { beforeAll, describe, expect, it } from "vitest";
import { createDb, sqlAs, type Db } from "./harness";

const A = "00000000-0000-4000-8000-0000000000f1";
let db: Db;
let brand = "";
const add = (url = "https://forum.example/1") =>
  sqlAs(db, "service_role", null, `insert into public.brand_finds (brand_id, about, quote, url, keep_until) values ($1, 'The caller hung up.', 'she just hung up on me', $2, now() + interval '180 days')`, [brand, url]);

beforeAll(async () => {
  db = await createDb();
  await db.exec(`insert into auth.users (id, email) values ('${A}', 'f@example.com')`);
  const ws = (await db.query<{ id: string }>(`select workspace_id as id from public.workspace_members where profile_id = '${A}'`)).rows[0]!.id;
  brand = (await db.query<{ id: string }>(`insert into public.brands (workspace_id, created_by, name, source_kind, source_url) values ($1, $2, 'B', 'website', 'https://b.test') returning id`, [ws, A])).rows[0]!.id;
}, 60_000);

describe("the hidden list of finds", () => {
  it("keeps the same words from the same page once, and only from a real link", async () => {
    await add();
    await expect(add()).rejects.toThrow(/duplicate/);
    await expect(add("javascript:alert(1)")).rejects.toThrow(/check/);
  });

  it("is closed to browsers, the brand's own members included", async () => {
    for (const role of ["anon", "authenticated"] as const) await expect(sqlAs(db, role, A, `select 1 from public.brand_finds`)).rejects.toThrow(/permission denied/);
  });
});
