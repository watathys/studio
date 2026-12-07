import { beforeAll, describe, expect, it } from "vitest";
import { createDb, sqlAs, type Db } from "./harness";

const ADA = "00000000-0000-4000-8000-0000000000a1";
const BEN = "00000000-0000-4000-8000-0000000000b1";
const VOICE = "esmIoWV5fXY1PMEJZPOz";

let db: Db;
const as = (uid: string, sql: string, params: unknown[] = []) => sqlAs(db, "authenticated", uid, sql, params);
const anon = (sql: string, params: unknown[] = []) => sqlAs(db, "anon", null, sql, params);
const DENIED = /permission denied|row-level security|violates/i;

const save = (uid: string, owner: string, voice = VOICE) =>
  as(uid, `insert into public.saved_voices (user_id, voice_id, name, listing) values ($1, $2, 'Nathaniel', '{"accent":"british"}') returning voice_id`, [owner, voice]);

beforeAll(async () => {
  db = await createDb();
  await db.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${ADA}', 'ada@example.com', '{}'),
      ('${BEN}', 'ben@example.com', '{}');
  `);
});

describe("saved_voices", () => {
  it("lets a person save a voice for themselves", async () => {
    expect((await save(ADA, ADA)).rows).toHaveLength(1);
  });

  it("keeps one row per person and voice", async () => {
    await expect(save(ADA, ADA)).rejects.toThrow(/duplicate key/i);
  });

  it("does not let anyone save a voice into someone else's list", async () => {
    await expect(save(BEN, ADA, "aaaaaaaaaaaaaaaaaaaa")).rejects.toThrow(DENIED);
  });

  it("shows a person only their own voices", async () => {
    expect((await as(ADA, "select voice_id from public.saved_voices")).rows).toHaveLength(1);
    expect((await as(BEN, "select voice_id from public.saved_voices")).rows).toHaveLength(0);
  });

  it("keeps a person from removing someone else's voice", async () => {
    await as(BEN, "delete from public.saved_voices where voice_id = $1", [VOICE]);
    expect((await as(ADA, "select voice_id from public.saved_voices")).rows).toHaveLength(1);
  });

  it("has no update, and nothing for visitors who are not signed in", async () => {
    await expect(as(ADA, "update public.saved_voices set name = 'x'")).rejects.toThrow(DENIED);
    await expect(anon("select * from public.saved_voices")).rejects.toThrow(DENIED);
    await expect(anon(`insert into public.saved_voices (user_id, voice_id, name) values ('${ADA}', 'bbbbbbbbbbbbbbbbbbbb', 'x')`)).rejects.toThrow(DENIED);
  });

  it("refuses an odd voice id or a listing that is not an object", async () => {
    await expect(as(ADA, `insert into public.saved_voices (user_id, voice_id, name) values ('${ADA}', 'short', 'x')`)).rejects.toThrow(DENIED);
    await expect(as(ADA, `insert into public.saved_voices (user_id, voice_id, name, listing) values ('${ADA}', 'cccccccccccccccccccc', 'x', '[]')`)).rejects.toThrow(DENIED);
  });

  it("lets a person remove their own voice", async () => {
    await as(ADA, "delete from public.saved_voices where voice_id = $1", [VOICE]);
    expect((await as(ADA, "select voice_id from public.saved_voices")).rows).toHaveLength(0);
  });
});
