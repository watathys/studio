import fs from "node:fs/promises";
import path from "node:path";

/** A file the build made, refusing links: what we read or upload must really be inside its folder. */
export async function builtFile(work: string, name: string): Promise<string | null> {
  const file = path.join(work, name);
  const info = await fs.lstat(file).catch(() => null);
  if (!info) return null;
  const [real, root] = await Promise.all([fs.realpath(file), fs.realpath(work)]);
  if (!info.isFile() || !real.startsWith(root + path.sep)) throw new Error(`the build made ${name} point outside its own folder`);
  return real;
}

export async function builtText(work: string, name: string, limit = 200_000): Promise<string> {
  const file = await builtFile(work, name);
  return file ? (await fs.readFile(file, "utf8")).slice(0, limit).trim() : "";
}

export async function builtJson(work: string, name: string): Promise<unknown> {
  try {
    return JSON.parse(await builtText(work, name, 2_000_000));
  } catch {
    return null;
  }
}

export const exists = (p: string): Promise<boolean> =>
  fs.access(p).then(
    () => true,
    () => false,
  );
