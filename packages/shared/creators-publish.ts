import { z } from "zod";
import { previewPath } from "./schemas/creators";
import { StyleKindSchema } from "./schemas/style";

/** What a style's public URL is made of. Lowercase words joined by dashes, never a reserved route name. */
const RESERVED_SLUGS = new Set(["new", "admin", "api", "app", "login", "creators", "styles", "lore", "lore-studio", "default"]);

export const StyleSlugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "lowercase letters and digits, joined by single dashes")
  .min(3, "at least 3 characters")
  .max(40, "at most 40 characters")
  .refine((s) => !RESERVED_SLUGS.has(s), "that name is reserved");

/** What the "new style" form sends. */
export const NewStyleSchema = z.object({
  name: z.string().trim().min(1, "Give the style a name").max(120),
  slug: StyleSlugSchema,
  kind: StyleKindSchema,
});

/** "Paper Lanterns!" -> "paper-lanterns". May return something too short: the schema decides. */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

// -------------------------------------------------------------- publishing --

export const MAX_PUBLISHED_STILLS = 8;

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  mp4: "video/mp4",
};

export type CopyPlan = { from: string; to: string; contentType: string };

export type PublishInput = {
  creatorId: string;
  submissionId: string;
  styleSlug: string;
  version: number;
  samplePaths: string[];
  previewPath: string | null;
  referencePaths: string[];
};

export type PublishPlan = {
  /** Sample frames -> the public previews bucket. */
  stills: CopyPlan[];
  /** The preview clip -> the public previews bucket. */
  preview: CopyPlan | null;
  /** Reference frames -> the private reference bucket the planner reads. */
  references: CopyPlan[];
};

/** `n` items spread over the list, always including the first. */
export function pickEvenly<T>(items: readonly T[], n: number): T[] {
  if (items.length <= n) return [...items];
  if (n <= 1) return items.slice(0, n);
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(items[Math.round((i * (items.length - 1)) / (n - 1))]!);
  return out;
}

/**
 * Which files an approval copies where. Every source must be one the checker wrote for THIS submission
 * (`<creator>/<submission>/out/...`), so a bad row can never publish another creator's files.
 */
export function planPublish(input: PublishInput): PublishPlan {
  const prefix = `${input.creatorId}/${input.submissionId}/out/`;
  const ext = (p: string) => p.slice(p.lastIndexOf(".") + 1).toLowerCase();
  const rel = (p: string) => {
    if (!p.startsWith(prefix) || p.includes("..") || p.includes("//") || p.includes("\\")) {
      throw new Error(`"${p}" is not a file of this submission`);
    }
    return p.slice(prefix.length);
  };
  const base = (p: string) => rel(p).split("/").pop()!;
  const contentType = (p: string, kinds: string[]) => {
    const e = ext(p);
    const t = CONTENT_TYPES[e];
    if (!t || !kinds.includes(e)) throw new Error(`"${p}" is not a supported file type`);
    return t;
  };
  const images = ["png", "jpg", "jpeg", "webp"];

  const seen = new Set<string>();
  const stills = pickEvenly(input.samplePaths, MAX_PUBLISHED_STILLS).map((from) => {
    let to = previewPath(input.styleSlug, input.version, base(from));
    if (seen.has(to)) to = previewPath(input.styleSlug, input.version, `${seen.size}-${base(from)}`);
    seen.add(to);
    return { from, to, contentType: contentType(from, images) };
  });

  const preview = input.previewPath
    ? {
        from: input.previewPath,
        to: previewPath(input.styleSlug, input.version, "preview.mp4"),
        contentType: contentType(input.previewPath, ["mp4"]),
      }
    : null;

  const references = input.referencePaths.map((from) => ({
    from,
    to: previewPath(input.styleSlug, input.version, rel(from)),
    contentType: contentType(from, images),
  }));

  return { stills, preview, references };
}
