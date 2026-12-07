import { NextResponse, type NextRequest } from "next/server";
import { filterListings, findVoices, VOICE_FILTERS, type VoicePage, type VoiceQuery, type VoiceSort } from "@lore/ai";
import { listSavedVoices } from "@/lib/voices/saved";
import { createClient } from "@/lib/supabase/server";

const SORTS: readonly VoiceSort[] = ["trending", "newest", "most_used", "most_cloned"];

/** One of the allowed filter values, or nothing (so a made-up value never reaches ElevenLabs). */
const pick = (value: string | null, allowed: readonly string[]) => (value && allowed.includes(value) ? value : undefined);

/**
 * Voices for the voice step, by `scope`: `library` (the whole ElevenLabs Voice Library), `default` (the voices that
 * come with ElevenLabs) or `saved` (this person's "Your voices"). The API key stays on the server; the browser only
 * ever sees names, tags and sample clips.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const q = request.nextUrl.searchParams;
  const page = Number(q.get("page"));
  const language = q.get("language");

  try {
    const scope = q.get("scope");
    const query: VoiceQuery = {
      scope: scope === "library" ? "library" : "mine",
      search: q.get("search")?.slice(0, 80) || undefined,
      gender: pick(q.get("gender"), VOICE_FILTERS.gender),
      age: pick(q.get("age"), VOICE_FILTERS.age),
      accent: pick(q.get("accent"), VOICE_FILTERS.accent),
      useCase: pick(q.get("useCase"), VOICE_FILTERS.useCase),
      language: language && /^[a-z]{2,3}$/.test(language) ? language : undefined,
      sort: SORTS.find((s) => s === q.get("sort")),
      page: Number.isInteger(page) && page > 0 ? page : 0,
      pageSize: 20,
    };

    let result: VoicePage;
    if (scope === "saved") {
      const voices = filterListings(await listSavedVoices(supabase), query);
      result = { voices, hasMore: false, total: voices.length };
    } else if (scope === "default") {
      // The account also holds library voices that were added to it; the defaults are the ones ElevenLabs ships.
      const all = await findVoices(query);
      const voices = all.voices.filter((v) => v.category === "premade");
      result = { voices, hasMore: false, total: voices.length };
    } else {
      result = await findVoices(query);
    }
    return NextResponse.json(result, { headers: { "cache-control": scope === "saved" ? "no-store" : "private, max-age=60" } });
  } catch (e) {
    console.error("[voices] lookup failed:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "The voices could not be loaded. Try again." }, { status: 502 });
  }
}
