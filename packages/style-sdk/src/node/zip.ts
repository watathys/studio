import { unzipSync, zipSync, type Zippable } from "fflate";
import { isAllowedFile, isJunk, pathProblem, type PackFile } from "./files";
import { PACK_LIMITS } from "./limits";

/** A zip of the files, the same bytes every time for the same files (sorted, fixed timestamp). */
export function packZip(files: PackFile[]): Uint8Array {
  const sorted = [...files].sort((a, b) => (a.path < b.path ? -1 : 1));
  const entries: Zippable = {};
  for (const f of sorted) entries[f.path] = [f.bytes, { mtime: new Date("2026-01-01T00:00:00Z"), level: 6 }];
  return zipSync(entries);
}

export type UnzipResult = { ok: true; files: PackFile[] } | { ok: false; problems: string[] };

/**
 * Reads an uploaded zip safely: every name is checked, sizes are checked from the zip's own headers BEFORE anything
 * is inflated (a zip bomb is refused, not expanded), and the bytes that come out must match what the header said.
 * Nothing is written to disk here and nothing is run.
 */
export function safeUnzip(zip: Uint8Array): UnzipResult {
  const problems: string[] = [];
  let count = 0;
  let total = 0;
  let raw: Record<string, Uint8Array>;
  const declared = new Map<string, number>();
  try {
    raw = unzipSync(zip, {
      filter: (file) => {
        if (file.name.endsWith("/")) return false; // a folder entry
        if (isJunk(file.name)) return false; // .git, node_modules, lock files, what macOS adds
        count++;
        total += file.originalSize;
        declared.set(file.name, file.originalSize);
        const bad = pathProblem(file.name);
        if (bad) {
          problems.push(`${file.name}: ${bad}`);
          return false;
        }
        if (!isAllowedFile(file.name)) {
          problems.push(`${file.name}: this kind of file is not allowed in a pack`);
          return false;
        }
        if (file.originalSize > PACK_LIMITS.fileBytes) {
          problems.push(`${file.name}: ${(file.originalSize / 1024 / 1024).toFixed(1)} MB is over the ${PACK_LIMITS.fileBytes / 1024 / 1024} MB limit for one file`);
          return false;
        }
        // Do not inflate anything once the totals are already over: the answer is "no" either way.
        return count <= PACK_LIMITS.files && total <= PACK_LIMITS.totalBytes;
      },
    });
  } catch (e) {
    return { ok: false, problems: [`This is not a readable zip file (${e instanceof Error ? e.message : String(e)}).`] };
  }
  if (count > PACK_LIMITS.files) problems.push(`The zip has ${count} files; the limit is ${PACK_LIMITS.files}.`);
  if (total > PACK_LIMITS.totalBytes) problems.push(`The files add up to ${(total / 1024 / 1024).toFixed(0)} MB uncompressed; the limit is ${PACK_LIMITS.totalBytes / 1024 / 1024} MB.`);
  const files: PackFile[] = [];
  for (const [name, bytes] of Object.entries(raw)) {
    if (bytes.length !== declared.get(name)) {
      problems.push(`${name}: the file is not the size the zip says it is`);
      continue;
    }
    files.push({ path: name, bytes });
  }
  if (!files.length && !problems.length) problems.push("The zip is empty.");
  return problems.length ? { ok: false, problems } : { ok: true, files };
}

/**
 * A single top-level folder wrapping everything (what "Compress" on a folder makes) is removed, so the manifest is at
 * the root either way.
 */
export function stripWrapperFolder(files: PackFile[]): PackFile[] {
  if (!files.length || files.some((f) => !f.path.includes("/"))) return files;
  const top = files[0]!.path.split("/")[0]!;
  return files.every((f) => f.path.startsWith(`${top}/`)) ? files.map((f) => ({ ...f, path: f.path.slice(top.length + 1) })) : files;
}
