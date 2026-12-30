// What a build needs besides the kit: Remotion and three.js, Python with numpy, and a Chrome. Installed once per look and
// version, then copied into each build by the file system's own copy (instant, and no extra space).
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { FilmLook } from "@lore/shared";
import { run } from "../render/media";
import { exists } from "./files";
import { kitDir, TOOL_PATH, type FilmConfig } from "./paths";

const PYTHON_PACKAGES = ["numpy==2.6.0", "scipy==1.18.1", "pillow==13.0.0"];
const SYSTEM_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

export type FilmTools = {
  /** The folder builds may read. */
  root: string;
  modules: string;
  python: string;
  /** Empty: Remotion's own. */
  chrome: string;
};

const waiting = new Map<string, Promise<unknown>>();
/** One install at a time in this process, however many slots ask. */
function once<T>(key: string, work: () => Promise<T>): Promise<T> {
  const running = (waiting.get(key) as Promise<T> | undefined) ?? work().finally(() => waiting.delete(key));
  waiting.set(key, running);
  return running;
}

/** Makes a folder by filling a temporary one first, so a stopped install is never mistaken for a finished one. */
async function make(dir: string, fill: (tmp: string) => Promise<void>): Promise<void> {
  if (await exists(dir)) return;
  const tmp = `${dir}.${process.pid}.part`;
  await fs.rm(tmp, { recursive: true, force: true });
  await fs.mkdir(tmp, { recursive: true });
  await fill(tmp);
  await fs.rename(tmp, dir);
}

const sh = (cwd: string, command: string) => run("/bin/bash", ["-c", `cd "$0" && export PATH="$1" && ${command}`, cwd, TOOL_PATH]);

export function filmTools(config: FilmConfig, look: FilmLook, log?: (m: string) => void): Promise<FilmTools> {
  return once(look, async () => {
    const root = path.join(config.dir, "_tools");
    await fs.mkdir(root, { recursive: true });
    const kit = kitDir(look);
    const lock = await fs.readFile(path.join(kit, "package-lock.json"));
    const node = path.join(root, `${look}-${createHash("sha256").update(lock).digest("hex").slice(0, 12)}`);
    await make(node, async (tmp) => {
      log?.(`installing the film tools for ${look} (once)`);
      await Promise.all(["package.json", "package-lock.json"].map((f) => fs.copyFile(path.join(kit, f), path.join(tmp, f))));
      await sh(tmp, "npm ci --ignore-scripts --no-audit --no-fund");
    });

    const python = path.join(root, `python-${createHash("sha256").update(PYTHON_PACKAGES.join()).digest("hex").slice(0, 12)}`);
    // A Python environment has its own path written inside it, so it is made in place and marked when it is ready.
    if (!(await exists(path.join(python, ".ready")))) {
      log?.("installing the film's Python (once)");
      await fs.rm(python, { recursive: true, force: true });
      await sh(root, `python3 -m venv "${python}" && "${python}/bin/pip" install --quiet --only-binary :all: ${PYTHON_PACKAGES.join(" ")}`);
      await fs.writeFile(path.join(python, ".ready"), "");
    }
    return { root, modules: path.join(node, "node_modules"), python: path.join(python, "bin/python"), chrome: (await exists(SYSTEM_CHROME)) ? SYSTEM_CHROME : "" };
  });
}
