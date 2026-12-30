import { beforeAll, describe, expect, it } from "vitest";
import { tableDefs, viewDefs } from "../database";
import { createDb, type Db } from "./harness";

type Col = { table_name: string; column_name: string; is_nullable: "YES" | "NO"; column_default: string | null };

let db: Db;
let columns: Col[];

beforeAll(async () => {
  db = await createDb();
  const r = await db.query<Col>(
    `select table_name, column_name, is_nullable, column_default
     from information_schema.columns where table_schema = 'public'`,
  );
  columns = r.rows;
}, 60_000);

const colsOf = (name: string) => columns.filter((c) => c.table_name === name);

describe("tables match their zod schemas", () => {
  for (const [name, def] of Object.entries(tableDefs)) {
    it(name, () => {
      const dbCols = colsOf(name);
      const shape = def.row.shape as Record<string, { safeParse: (v: unknown) => { success: boolean } }>;

      // Same columns.
      expect(dbCols.map((c) => c.column_name).sort()).toEqual(Object.keys(shape).sort());

      for (const c of dbCols) {
        const zodAllowsNull = shape[c.column_name]!.safeParse(null).success;
        // Same nullability.
        expect(zodAllowsNull, `${name}.${c.column_name} nullability`).toBe(c.is_nullable === "YES");
      }

      // Insert-optional columns = nullable or has a default.
      const optionalInDb = dbCols
        .filter((c) => c.is_nullable === "YES" || c.column_default !== null)
        .map((c) => c.column_name)
        .sort();
      expect([...def.insertOptional].sort(), `${name} insertOptional`).toEqual(optionalInDb);
    });
  }

  it("covers every public table", async () => {
    const r = await db.query<{ tablename: string }>(
      `select tablename from pg_tables where schemaname = 'public'`,
    );
    expect(r.rows.map((t) => t.tablename).sort()).toEqual(
      [...Object.keys(tableDefs), "social_account_tokens"].sort(),
    );
  });
});

describe("views match their zod schemas", () => {
  for (const [name, schema] of Object.entries(viewDefs)) {
    it(name, () => {
      expect(colsOf(name).map((c) => c.column_name).sort()).toEqual(Object.keys(schema.shape).sort());
    });
  }
});

describe("security basics", () => {
  it("RLS is enabled on every public table", async () => {
    const r = await db.query<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    expect(r.rows).toEqual([]);
  });

  it("jobs, renders, render_shots and the brand tables the pages watch are in the realtime publication", async () => {
    const r = await db.query<{ tablename: string }>(
      `select tablename from pg_publication_tables where pubname = 'supabase_realtime'`,
    );
    expect(r.rows.map((t) => t.tablename).sort()).toEqual(["brand_item_posts", "brand_items", "brand_jobs", "jobs", "render_shots", "renders"]);
  });
});
