import { describe, expect, it } from "vitest";
import { registerStyles, type StylesDb, type StyleToRegister } from "../register";

const ink: StyleToRegister = { slug: "ink-mill", name: "Ink Mill", kind: "2d", catalog: { sets: [{ id: "mill", description: "a mill" }] } as never, guideMd: "# Ink Mill" };

function fakeDb(rows: { id: string; slug: string; creator_id: string | null; status: string }[] = [], versions: { style_id: string; version: number; catalog: unknown; guide_md: string }[] = []) {
  const writes: string[] = [];
  const db: StylesDb = {
    async findStyle(slug) {
      return rows.find((r) => r.slug === slug) ?? null;
    },
    async createStyle(s) {
      writes.push(`create ${s.slug}`);
      rows.push({ id: `id-${s.slug}`, slug: s.slug, creator_id: null, status: "live" });
      return `id-${s.slug}`;
    },
    async latestVersion(styleId) {
      return versions.filter((v) => v.style_id === styleId).sort((a, b) => b.version - a.version)[0] ?? null;
    },
    async addVersion(styleId, version) {
      writes.push(`version ${styleId} v${version}`);
    },
    async makeLive(styleId) {
      writes.push(`live ${styleId}`);
    },
  };
  return { db, writes };
}

describe("registerStyles", () => {
  it("only reports what it would do unless told to write", async () => {
    const { db, writes } = fakeDb();
    const report = await registerStyles([ink], db, { write: false });
    expect(report).toEqual(["ink-mill: would add the style and version 1"]);
    expect(writes).toEqual([]);
  });

  it("adds a new style as Lore Studio's own, live, with version 1", async () => {
    const { db, writes } = fakeDb();
    await registerStyles([ink], db, { write: true });
    expect(writes).toEqual(["create ink-mill", "version id-ink-mill v1"]);
  });

  it("adds a version only when the catalog or guide changed", async () => {
    const same = fakeDb([{ id: "s1", slug: "ink-mill", creator_id: null, status: "live" }], [{ style_id: "s1", version: 3, catalog: ink.catalog, guide_md: ink.guideMd }]);
    expect(await registerStyles([ink], same.db, { write: true })).toEqual(["ink-mill: up to date (version 3)"]);
    expect(same.writes).toEqual([]);

    const changed = fakeDb([{ id: "s1", slug: "ink-mill", creator_id: null, status: "draft" }], [{ style_id: "s1", version: 3, catalog: ink.catalog, guide_md: "# old" }]);
    expect(await registerStyles([ink], changed.db, { write: true })).toEqual(["ink-mill: added version 4"]);
    expect(changed.writes).toEqual(["version s1 v4", "live s1"]);
  });

  it("never touches a style with the same slug that a creator owns", async () => {
    const { db, writes } = fakeDb([{ id: "s1", slug: "ink-mill", creator_id: "someone", status: "live" }]);
    expect(await registerStyles([ink], db, { write: true })).toEqual(["ink-mill: skipped, a creator owns a style with this slug"]);
    expect(writes).toEqual([]);
  });
});
