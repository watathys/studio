import path from "node:path";
import { fileURLToPath } from "node:url";

/** The folder of the @lore/style-sdk package (the one with package.json), wherever it is installed. */
export const SDK_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const SDK_ENTRY = path.join(SDK_DIR, "src/index.ts");

export const isInside = (root: string, target: string) => {
  const r = path.resolve(root);
  const t = path.resolve(target);
  return t === r || t.startsWith(r + path.sep);
};
