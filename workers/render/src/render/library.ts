import fs from "node:fs/promises";
import path from "node:path";
import { clipPath, type ShotClipRow } from "@lore/shared";
import type { RenderStore } from "./store";

export type ClipInfo = { file: string; frames: number; thumb: string | null };

/**
 * The shot-clip cache. The truth is the `shot_clips` table plus the file in the `renders` bucket (shared by every
 * project and every worker); each worker also keeps copies on local disk, so joining a video needs no downloads
 * for clips it has drawn or used lately.
 */
export class ClipLibrary {
  constructor(
    private readonly store: RenderStore,
    /** A folder on local disk. Safe to delete any time. */
    private readonly dir: string,
  ) {}

  file(key: string): string {
    return path.join(this.dir, key.slice(0, 2), `${key}.mp4`);
  }

  /** The clip if it is cached (and brings it to local disk), else null. A row whose file is gone is removed. */
  async lookup(key: string): Promise<ClipInfo | null> {
    const row = await this.store.getClip(key);
    if (!row) return null;
    if (!(await this.ensureFile(row))) {
      await this.store.deleteClip(key);
      return null;
    }
    return { file: this.file(key), frames: row.frames, thumb: row.thumb };
  }

  /** The local file of a clip that must exist. Throws if it does not (the caller should draw it again). */
  async ensureLocal(key: string): Promise<string> {
    const row = await this.store.getClip(key);
    if (!row || !(await this.ensureFile(row))) throw new Error(`clip ${key.slice(0, 8)} is not in the cache`);
    return this.file(key);
  }

  /** Stores a freshly drawn clip: bucket first, then the table row, so a row always points at a real file. */
  async put(key: string, source: string, info: { frames: number; thumb: string | null }): Promise<void> {
    const bytes = (await fs.stat(source)).size;
    const dest = this.file(key);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.copyFile(source, dest);
    const clip = clipPath(key);
    await this.store.uploadFile(clip, dest, "video/mp4");
    await this.store.saveClip({ key, path: clip, frames: info.frames, thumb: info.thumb, bytes });
  }

  /** Forgets a clip everywhere, so the next render draws it again. */
  async drop(key: string): Promise<void> {
    await this.store.deleteClip(key);
    await fs.rm(this.file(key), { force: true });
  }

  private async ensureFile(row: ShotClipRow): Promise<boolean> {
    const dest = this.file(row.key);
    const size = await fs.stat(dest).then((s) => s.size, () => -1);
    if (size === row.bytes) return true;
    await fs.mkdir(path.dirname(dest), { recursive: true });
    const part = `${dest}.${process.pid}.part`;
    if (!(await this.store.downloadFile(row.path, part))) return false;
    await fs.rename(part, dest);
    return (await fs.stat(dest)).size === row.bytes;
  }
}

/** Deletes the least recently used local clip copies until the folder is under `maxBytes`. Returns how many it removed. */
export async function pruneCache(dir: string, maxBytes: number): Promise<number> {
  const files: { file: string; size: number; used: number }[] = [];
  const folders = await fs.readdir(dir).catch(() => [] as string[]);
  for (const sub of folders) {
    const names = await fs.readdir(path.join(dir, sub)).catch(() => [] as string[]);
    for (const name of names) {
      const file = path.join(dir, sub, name);
      const st = await fs.stat(file).catch(() => null);
      if (st?.isFile()) files.push({ file, size: st.size, used: Math.max(st.atimeMs, st.mtimeMs) });
    }
  }
  let total = files.reduce((n, f) => n + f.size, 0);
  let removed = 0;
  for (const f of files.sort((a, b) => a.used - b.used)) {
    if (total <= maxBytes) break;
    await fs.rm(f.file, { force: true });
    total -= f.size;
    removed++;
  }
  return removed;
}
