import { CreatorLinkSchema, WebUrlSchema } from "@lore/shared";

/** The address if it is an http(s) link, otherwise null. Creators can write these fields through the API, so every link shown to anyone goes through this. */
export function safeHref(url: string | null | undefined): string | null {
  if (!url) return null;
  const r = WebUrlSchema.safeParse(url);
  return r.success ? r.data : null;
}

/** A creator's profile links, keeping only the well-formed http(s) ones. */
export function safeLinks(raw: unknown): { label: string; url: string }[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 6).flatMap((l) => {
    const r = CreatorLinkSchema.safeParse(l);
    return r.success ? [r.data] : [];
  });
}
