import { z } from "zod";
import { StyleKindSchema } from "@lore/shared";

export const MANIFEST_FILE = "lore-style.json";

/** `lore-style.json`: what a pack says about itself. The upload form's slug and kind must match it. */
export const ManifestSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    slug: z.string().regex(/^[a-z0-9-]+$/, "lowercase letters, digits and dashes"),
    kind: StyleKindSchema,
    /** The file that default-exports `defineStylePack(...)`, relative to the repo. */
    entry: z
      .string()
      .max(200)
      .refine((p) => !p.startsWith("/") && !p.includes("..") && !p.includes("\\") && /\.(tsx?|jsx?|mjs)$/.test(p), "a relative .ts, .tsx or .js path inside the repo")
      .default("src/pack.tsx"),
  })
  .strict();
export type Manifest = z.infer<typeof ManifestSchema>;

export function parseManifest(text: string): { ok: true; manifest: Manifest } | { ok: false; problems: string[] } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    return { ok: false, problems: [`${MANIFEST_FILE} is not valid JSON: ${e instanceof Error ? e.message : String(e)}`] };
  }
  const r = ManifestSchema.safeParse(json);
  if (r.success) return { ok: true, manifest: r.data };
  return { ok: false, problems: r.error.issues.map((i) => `${MANIFEST_FILE} ${i.path.join(".") || "(root)"}: ${i.message}`) };
}
