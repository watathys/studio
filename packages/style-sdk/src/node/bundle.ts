import fs from "node:fs/promises";
import path from "node:path";
import * as esbuild from "esbuild";
import { PACK_LIMITS, isAllowedImport } from "./limits";
import { SDK_DIR, SDK_ENTRY, isInside } from "./paths";

export type BundleTarget = "browser" | "node";

export type BundleResult =
  | { ok: true; outFile: string; bytes: number; inputs: number; warnings: string[] }
  | { ok: false; errors: string[] };

const fmt = (m: esbuild.Message) => `${m.location ? `${m.location.file}:${m.location.line}: ` : ""}${m.text}`;

/**
 * Bundles a pack's entry file into one ES module.
 *
 * - "browser": what the render page loads. react, remotion and the SDK stay external (the render supplies the one copy
 *   of each, so a pack cannot bring its own React); pictures and fonts are inlined as data URLs.
 * - "node": everything bundled, used only to load the pack and read its catalog and guide.
 *
 * Only files inside the pack and the packages in ALLOWED_IMPORTS can be imported: no escaping the folder with "../",
 * no installing anything else.
 */
export async function bundlePack(args: { srcDir: string; entry: string; outFile: string; target: BundleTarget }): Promise<BundleResult> {
  const root = path.resolve(args.srcDir);
  // esbuild reports files by their real path; on a Mac /var is a link to /private/var, so accept both spellings.
  const realRoot = await fs.realpath(root).catch(() => root);
  const inRoot = (p: string) => isInside(root, p) || isInside(realRoot, p);
  const entryFile = path.join(root, args.entry);
  if (!isInside(root, entryFile)) return { ok: false, errors: [`The entry file ${args.entry} is outside the pack.`] };

  const guard: esbuild.Plugin = {
    name: "lore-guard",
    setup(build) {
      build.onResolve({ filter: /.*/ }, async (a) => {
        if (a.kind === "entry-point" || a.pluginData?.loreGuard) return undefined;
        // Imports made by the SDK, @lore/shared and their packages (node bundle only) resolve as they normally do.
        if (a.importer && !inRoot(a.importer)) return undefined;

        const relative = a.path.startsWith(".") || a.path.startsWith("/");
        if (relative) {
          const r = await build.resolve(a.path, { resolveDir: a.resolveDir, kind: a.kind, importer: a.importer, namespace: a.namespace, pluginData: { loreGuard: true } });
          if (r.errors.length) return { errors: r.errors };
          if (!inRoot(r.path)) return { errors: [{ text: `"${a.path}" is outside the pack folder. A pack can only import its own files.` }] };
          return r;
        }
        if (!isAllowedImport(a.path)) {
          return { errors: [{ text: `"${a.path}" is not available. A pack can only import its own files, react, remotion and @lore/style-sdk (the sandbox has no network).` }] };
        }
        if (args.target === "browser") return { path: a.path, external: true };
        if (a.path === "@lore/style-sdk") return { path: SDK_ENTRY };
        const r = await build.resolve(a.path, { resolveDir: SDK_DIR, kind: a.kind, pluginData: { loreGuard: true } });
        return r.errors.length ? { errors: r.errors.map((e) => ({ text: `"${a.path}" is not installed in this sandbox (${e.text}).` })) } : r;
      });
    },
  };

  try {
    const r = await esbuild.build({
      absWorkingDir: root,
      entryPoints: [entryFile],
      outfile: path.resolve(args.outFile),
      bundle: true,
      format: "esm",
      platform: args.target === "node" ? "node" : "browser",
      target: "es2022",
      jsx: "automatic",
      sourcemap: false,
      minify: false,
      metafile: true,
      logLevel: "silent",
      define: { "process.env.NODE_ENV": '"production"' },
      loader: {
        ".png": "dataurl", ".jpg": "dataurl", ".jpeg": "dataurl", ".webp": "dataurl", ".svg": "dataurl",
        ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl", ".otf": "dataurl",
        ".txt": "text", ".md": "text",
      },
      plugins: [guard],
      // The node bundle includes React and Remotion, which sometimes ask for `require`.
      ...(args.target === "node" ? { banner: { js: "import { createRequire as __lore_cr } from 'node:module'; const require = __lore_cr(import.meta.url);" } } : {}),
    });
    const out = Object.entries(r.metafile.outputs)[0];
    const bytes = out ? out[1].bytes : 0;
    if (args.target === "browser" && bytes > PACK_LIMITS.bundleBytes) {
      return { ok: false, errors: [`The built style is ${(bytes / 1024 / 1024).toFixed(1)} MB; the limit is ${PACK_LIMITS.bundleBytes / 1024 / 1024} MB. Shrink the pictures and fonts.`] };
    }
    return { ok: true, outFile: path.resolve(args.outFile), bytes, inputs: Object.keys(r.metafile.inputs).length, warnings: r.warnings.map(fmt) };
  } catch (e) {
    const errors = (e as esbuild.BuildFailure).errors;
    return { ok: false, errors: errors?.length ? errors.map(fmt).slice(0, 20) : [e instanceof Error ? e.message : String(e)] };
  }
}
