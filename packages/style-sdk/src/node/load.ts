import { pathToFileURL } from "node:url";
import { StylePackDataSchema, type StylePackData } from "@lore/shared";
import { StyleDefinitionError, type DefinedStylePack } from "../define";

export type LoadResult =
  | { ok: true; pack: DefinedStylePack; data: StylePackData }
  | { ok: false; errors: string[] };

/**
 * Imports a bundled pack and checks what it exports. This RUNS the pack's top-level code, so it only ever happens in
 * the sandbox (or on the creator's own machine, through `lore-style check`).
 */
export async function loadPack(bundleFile: string): Promise<LoadResult> {
  let mod: Record<string, unknown>;
  try {
    mod = (await import(`${pathToFileURL(bundleFile).href}?v=${Date.now()}`)) as Record<string, unknown>;
  } catch (e) {
    if (e instanceof StyleDefinitionError) return { ok: false, errors: e.problems };
    return { ok: false, errors: [`The style failed while loading: ${e instanceof Error ? e.message : String(e)}`] };
  }
  const pack = (mod.default ?? mod.pack) as Partial<DefinedStylePack> | undefined;
  if (!pack || typeof pack !== "object" || typeof pack.Composition !== "function" || !pack.resolved || !pack.catalog) {
    return { ok: false, errors: ["The entry file must `export default defineStylePack({...})` (from @lore/style-sdk)."] };
  }
  const data = StylePackDataSchema.safeParse({ slug: pack.slug, kind: pack.kind, catalog: pack.catalog, guideMd: pack.guideMd, referenceFrames: pack.referenceFrames });
  if (!data.success) return { ok: false, errors: data.error.issues.map((i) => `${i.path.join(".") || "(style)"}: ${i.message}`) };
  return { ok: true, pack: pack as DefinedStylePack, data: data.data };
}
