import "server-only";
import { BriefSourceSchema, ReadingNoteSchema } from "@lore/shared";
import type { createClient } from "@/lib/supabase/server";

/** What a brief was written from, as far as the pages behind the client's sign-in go. */

type Db = Awaited<ReturnType<typeof createClient>>;

export function wasSeenSignedIn(note: unknown): boolean {
  const parsed = ReadingNoteSchema.safeParse(note ?? {});
  return parsed.success && (parsed.data.tour?.signed_in_pages ?? 0) > 0;
}

/** What each version of the brief was written from, by the brief's id. */
export async function loadReadings(db: Db, brandId: string) {
  const { data, error } = await db.from("brand_briefs").select("id, sources, reading_note").eq("brand_id", brandId).order("version", { ascending: false }).limit(20);
  if (error) throw new Error(`could not load what the brief was written from: ${error.message}`);
  return new Map(data.map(({ id, ...reading }) => [id, reading]));
}

/** The addresses of the pages only a customer can open. */
export function signedInPages(sources: unknown): string[] {
  const parsed = BriefSourceSchema.array().safeParse(sources);
  return parsed.success ? parsed.data.filter((s) => s.kind === "app").map((s) => s.url) : [];
}

/** True when there is a brief, it was written without the pages behind the sign-in, and none is being written now. */
export async function canReadAgain(db: Db, brandId: string): Promise<boolean> {
  const [brief, job] = await Promise.all([
    db.from("brand_briefs").select("reading_note").eq("brand_id", brandId).order("version", { ascending: false }).limit(1).maybeSingle(),
    db.from("brand_jobs").select("id").eq("brand_id", brandId).eq("kind", "brief").in("status", ["queued", "running"]).limit(1).maybeSingle(),
  ]);
  if (brief.error || job.error) throw new Error(`could not tell what the brief was written from: ${(brief.error ?? job.error)!.message}`);
  return brief.data !== null && !job.data && !wasSeenSignedIn(brief.data.reading_note);
}
