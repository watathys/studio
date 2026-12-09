// Puts Lore Studio's own styles (the ones this renderer can draw) into `styles` + `style_versions`, so a brand can pick
// them and the planner can plan in them. Safe to run again: a version is added only when the catalog or guide changed.
import type { StyleCatalog } from "@lore/shared";

export type StyleToRegister = { slug: string; name: string; kind: "2d" | "3d"; catalog: StyleCatalog; guideMd: string };

/** The database reads and writes this needs. The real one is in supabase-styles.ts; tests use a fake. */
export interface StylesDb {
  findStyle(slug: string): Promise<{ id: string; creator_id: string | null; status: string } | null>;
  /** Adds the style as Lore Studio's own (no creator), live. Returns its id. */
  createStyle(style: StyleToRegister): Promise<string>;
  latestVersion(styleId: string): Promise<{ version: number; catalog: unknown; guide_md: string } | null>;
  addVersion(styleId: string, version: number, style: StyleToRegister): Promise<void>;
  makeLive(styleId: string): Promise<void>;
}

/** JSON with object keys sorted: Postgres reorders jsonb keys, so plain JSON.stringify would see a change every time. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined);
    return `{${entries.sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

async function registerOne(style: StyleToRegister, db: StylesDb, write: boolean): Promise<string> {
  const row = await db.findStyle(style.slug);
  if (row && row.creator_id !== null) return `${style.slug}: skipped, a creator owns a style with this slug`;

  if (!row) {
    if (!write) return `${style.slug}: would add the style and version 1`;
    const id = await db.createStyle(style);
    await db.addVersion(id, 1, style);
    return `${style.slug}: added the style and version 1`;
  }

  const latest = await db.latestVersion(row.id);
  const same = latest && canonical(latest.catalog) === canonical(style.catalog) && latest.guide_md === style.guideMd;
  if (same && row.status === "live") return `${style.slug}: up to date (version ${latest.version})`;

  const next = same ? null : (latest?.version ?? 0) + 1;
  if (!write) return next ? `${style.slug}: would add version ${next}` : `${style.slug}: would make it live`;
  if (next) await db.addVersion(row.id, next, style);
  if (row.status !== "live") await db.makeLive(row.id);
  return next ? `${style.slug}: added version ${next}` : `${style.slug}: made it live`;
}

/** One line per style saying what was (or, without `write`, would be) done. */
export async function registerStyles(styles: readonly StyleToRegister[], db: StylesDb, opts: { write: boolean }): Promise<string[]> {
  const report: string[] = [];
  for (const style of styles) report.push(await registerOne(style, db, opts.write));
  return report;
}
