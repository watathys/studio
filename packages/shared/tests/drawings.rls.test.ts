import { beforeAll, describe, expect, it } from "vitest";
import { createDb, sqlAs, type Db } from "./harness";

const A = "00000000-0000-4000-8000-0000000000f1";
const B = "00000000-0000-4000-8000-0000000000f2";
let db: Db;
const ws: Record<string, string> = {};
const brands: string[] = [];

const service = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => sqlAs<T>(db, "service_role", null, sql, params);
let n = 0;
const add = (of: string, kind: string, description: string, shared: boolean, brand: string | null = null) =>
  service<{ id: string }>(`insert into public.drawings (workspace_id, brand_id, kind, slug, description, drawing, shared, fingerprint) values ($1, $2, $3, 'x', $4, '{}', $5, $6) returning id`, [ws[of], brand, kind, description, shared, String(++n).padStart(64, "0")]);
const found = async (of: string, words: string, brand: string | null = null, limit = 60) =>
  (await service<{ description: string; own: boolean }>(`select * from public.find_drawings($1, $2, $3, $4)`, [ws[of], brand, words, limit])).rows;

beforeAll(async () => {
  db = await createDb();
  await db.exec(`insert into auth.users (id, email) values ('${A}', 'a@example.com'), ('${B}', 'b@example.com');`);
  for (const [k, uid] of [["a", A], ["b", B]] as const) ws[k] = (await db.query<{ workspace_id: string }>(`select workspace_id from public.workspace_members where profile_id = '${uid}'`)).rows[0]!.workspace_id;
  for (const name of ["One", "Two"]) brands.push((await db.query<{ id: string }>(`insert into public.brands (workspace_id, created_by, name, source_kind, source_url) values ($1, $2, $3, 'website', 'https://example.com') returning id`, [ws.a, A, name])).rows[0]!.id);
  await add("a", "person", "A dentist in a white coat.", true);
  await add("a", "place", "The shop front of client one.", false, brands[0]);
  await add("a", "place", "A warehouse with racks.", true);
  await add("b", "place", "A bakery kitchen with ovens.", true);
  await add("b", "place", "The secret lab of client b.", false);
}, 60_000);

describe("the drawing library", () => {
  it("offers another company the general drawings and never the private ones", async () => {
    const all = (await found("b", "a visit to the dentist")).map((d) => d.description);
    expect(all).toContain("A dentist in a white coat.");
    expect(all).toContain("The secret lab of client b.");
    expect(all).not.toContain("The shop front of client one.");
  });

  it("keeps two brands of one company apart", async () => {
    const seen = async (brand: string | null) => (await found("a", "shop", brand)).some((d) => d.description === "The shop front of client one.");
    expect(await seen(brands[0]!)).toBe(true);
    expect(await seen(brands[1]!)).toBe(false);
    expect(await seen(null)).toBe(false);
  });

  it("puts a company's own first, then what fits the words, and stops at the limit", async () => {
    const places = await found("b", "racks in a warehouse");
    expect(places.filter((d) => /kitchen|lab|warehouse/.test(d.description)).map((d) => d.own)).toEqual([true, true, false]);
    expect(await found("b", "anything", null, 1)).toHaveLength(2); // one place, one person
    expect((await found("b", "")).length).toBeGreaterThan(0);
  });

  it("counts uses", async () => {
    const { rows } = await add("a", "object", "A club.", true);
    await service(`select public.count_drawing_uses($1)`, [[rows[0]!.id]]);
    expect((await service<{ uses: number }>(`select uses from public.drawings where id = $1`, [rows[0]!.id])).rows[0]!.uses).toBe(2);
  });

  it("is closed to browsers, members included", async () => {
    for (const role of ["anon", "authenticated"] as const) {
      await expect(sqlAs(db, role, A, `select 1 from public.drawings`)).rejects.toThrow(/permission denied/);
      await expect(sqlAs(db, role, A, `select * from public.find_drawings($1, null, 'x')`, [ws.b])).rejects.toThrow(/permission denied/);
      await expect(sqlAs(db, role, A, `select public.count_drawing_uses('{}')`)).rejects.toThrow(/permission denied/);
    }
  });
});
