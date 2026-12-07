import fs from "node:fs/promises";
import path from "node:path";
import { ALLOWED_EXTENSIONS, IGNORED_DIRS, PACK_LIMITS } from "./limits";

/** One file of a pack: a clean relative path with `/` separators, and its bytes. */
export interface PackFile {
  path: string;
  bytes: Uint8Array;
}

/** Why a path cannot be in a pack, or null when it is fine. */
export function pathProblem(p: string): string | null {
  if (!p || p.length > PACK_LIMITS.pathChars) return `path is empty or longer than ${PACK_LIMITS.pathChars} characters`;
  if (p.includes("\0") || p.includes("\\")) return "path has a backslash or a NUL character";
  if (p.startsWith("/") || /^[a-zA-Z]:/.test(p)) return "path is absolute";
  if (p.split("/").some((part) => part === ".." || part === "." || part === "")) return 'path has ".." or an empty part';
  const base = p.split("/").pop()!;
  if (base.startsWith(".env")) return "environment files are never uploaded";
  if (base.endsWith(".node")) return "native binaries are not allowed";
  return null;
}

const JUNK_FILES = new Set([".gitignore", ".gitattributes", ".DS_Store", "Thumbs.db", ".editorconfig", ".npmrc", "pnpm-lock.yaml", "package-lock.json", "yarn.lock", "bun.lockb"]);

/** Files that come along when a folder is zipped but are not part of a pack: dropped quietly, never an error. */
export function isJunk(p: string): boolean {
  const parts = p.split("/");
  const base = parts[parts.length - 1]!;
  return JUNK_FILES.has(base) || base.endsWith(".log") || parts.some((part) => IGNORED_DIRS.has(part) || part === "__MACOSX");
}

export const extensionOf = (p: string) => {
  const base = p.split("/").pop()!;
  const i = base.lastIndexOf(".");
  return i <= 0 ? "" : base.slice(i).toLowerCase();
};

export const isAllowedFile = (p: string) => ALLOWED_EXTENSIONS.has(extensionOf(p));

/** Reads a repo folder the way `lore-style pack` does: skips node_modules and build output, refuses symlinks. */
export async function readPackDir(root: string): Promise<{ files: PackFile[]; skipped: string[] }> {
  const files: PackFile[] = [];
  const skipped: string[] = [];
  async function walk(dir: string, rel: string) {
    for (const entry of (await fs.readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const relPath = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) {
        skipped.push(`${relPath} (symbolic link)`);
      } else if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
        await walk(path.join(dir, entry.name), relPath);
      } else if (entry.isFile()) {
        if (isJunk(relPath)) continue;
        const size = (await fs.stat(path.join(dir, entry.name))).size;
        if (size > PACK_LIMITS.fileBytes) {
          skipped.push(`${relPath} (${(size / 1024 / 1024).toFixed(1)} MB is over the ${PACK_LIMITS.fileBytes / 1024 / 1024} MB limit)`);
          continue;
        }
        files.push({ path: relPath, bytes: new Uint8Array(await fs.readFile(path.join(dir, entry.name))) });
      }
    }
  }
  await walk(root, "");
  return { files, skipped };
}

/** Writes files under `root`, refusing any path that would land outside it. */
export async function writePackDir(root: string, files: PackFile[]): Promise<void> {
  const base = path.resolve(root);
  for (const f of files) {
    const target = path.resolve(base, f.path);
    if (target !== base && !target.startsWith(base + path.sep)) throw new Error(`refusing to write outside the pack folder: ${f.path}`);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, f.bytes);
  }
}

export const textOf = (f: PackFile) => new TextDecoder("utf-8", { fatal: false }).decode(f.bytes);
