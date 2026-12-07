"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Bookmark, Check, Loader2, Pause, Play, Search, Sparkles } from "lucide-react";
import type { VoiceListing, VoiceSort } from "@lore/ai";
import { generateVideo } from "@/app/app/projects/[id]/voice/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveVoice, unsaveVoice } from "@/lib/voices/actions";
import { cn } from "@/lib/utils";

/** Where the list comes from: the whole library, the voices ElevenLabs ships with, or the ones this person saved. */
type Scope = "library" | "default" | "saved";

type Filters = { scope: Scope; search: string; gender: string; age: string; accent: string; useCase: string; language: string; sort: VoiceSort };

const INITIAL: Filters = { scope: "library", search: "", gender: "", age: "", accent: "", useCase: "", language: "en", sort: "trending" };

const pretty = (s: string) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const GENDERS = ["male", "female", "neutral"];
const AGES = ["young", "middle_aged", "old"];
const ACCENTS = ["american", "british", "australian", "irish", "scottish", "indian", "canadian", "african", "south african", "new zealand", "jamaican"];
const USE_CASES: [string, string][] = [
  ["narrative_story", "Narration & stories"],
  ["informative_educational", "Documentary & educational"],
  ["entertainment_tv", "TV & film"],
  ["social_media", "Social media"],
  ["advertisement", "Ads"],
  ["characters_animation", "Characters"],
  ["conversational", "Conversational"],
];
const SORTS: [VoiceSort, string][] = [
  ["trending", "Trending"],
  ["most_used", "Most used"],
  ["most_cloned", "Most added"],
  ["newest", "Newest"],
];
const LANGUAGES: [string, string][] = [
  ["en", "English"],
  ["es", "Spanish"],
  ["fr", "French"],
  ["de", "German"],
  ["it", "Italian"],
  ["pt", "Portuguese"],
  ["nl", "Dutch"],
  ["pl", "Polish"],
  ["sv", "Swedish"],
  ["tr", "Turkish"],
  ["ru", "Russian"],
  ["ar", "Arabic"],
  ["hi", "Hindi"],
  ["id", "Indonesian"],
  ["ja", "Japanese"],
  ["ko", "Korean"],
  ["zh", "Chinese"],
];
const USE_CASE_LABEL = new Map(USE_CASES);

const selectClass = "h-10 min-w-0 rounded-md border-2 border-input bg-card px-3 text-sm font-semibold focus-visible:border-foreground";

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted-foreground">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={cn(selectClass, value && "border-foreground text-foreground")}>
        {children}
      </select>
    </label>
  );
}

function query(f: Filters, page: number) {
  const p = new URLSearchParams({ scope: f.scope, sort: f.sort, page: String(page) });
  for (const k of ["search", "gender", "age", "accent", "useCase"] as const) if (f[k].trim()) p.set(k, f[k].trim());
  // Only the library has a reliable language tag.
  if (f.scope === "library" && f.language) p.set("language", f.language);
  return p.toString();
}

type Props = { projectId: string; currentVoiceId: string | null; recommendedIds: string[]; initialSavedIds: string[] };

/** What gets stored when a voice is saved: the listing as shown, without the account flag. */
const toSaved = ({ inAccount: _inAccount, ...v }: VoiceListing) => v;

/** Rows of voices from the whole ElevenLabs library, with search and filters. Pick one (or save it), then Generate. */
export function VoiceStep({ projectId, currentVoiceId, recommendedIds, initialSavedIds }: Props) {
  const router = useRouter();
  const [filters, setFilters] = useState<Filters>(INITIAL);
  const [search, setSearch] = useState("");
  const [voices, setVoices] = useState<VoiceListing[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(currentVoiceId);
  const [chosen, setChosen] = useState<VoiceListing | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Set<string>>(() => new Set(initialSavedIds));
  const [saving, setSaving] = useState<Set<string>>(() => new Set());
  const [pending, startTransition] = useTransition();
  const audio = useRef<HTMLAudioElement | null>(null);
  const request = useRef(0);

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    if (key === "scope") setError(null);
    setFilters((f) => ({ ...f, [key]: value }));
  };

  // Typing waits a moment before it searches.
  useEffect(() => {
    const t = setTimeout(() => set("search", search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (f: Filters, pageNumber: number) => {
    const mine = ++request.current;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/voices?${query(f, pageNumber)}`);
      const body = (await res.json()) as { voices?: VoiceListing[]; hasMore?: boolean; total?: number | null; error?: string };
      if (mine !== request.current) return;
      if (!res.ok || !body.voices) throw new Error(body.error ?? "The voices could not be loaded.");
      setVoices((cur) => (pageNumber === 0 ? body.voices! : [...cur, ...body.voices!]));
      setHasMore(Boolean(body.hasMore));
      setTotal(body.total ?? null);
      setPage(pageNumber);
    } catch (e) {
      if (mine === request.current) setLoadError(e instanceof Error ? e.message : "The voices could not be loaded.");
    } finally {
      if (mine === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(filters, 0);
  }, [filters, load]);

  useEffect(() => () => audio.current?.pause(), []);

  const togglePreview = (voice: VoiceListing) => {
    if (!voice.previewUrl) return;
    audio.current?.pause();
    if (playing === voice.id) return setPlaying(null);
    const el = new Audio(voice.previewUrl);
    el.onended = () => setPlaying(null);
    audio.current = el;
    setPlaying(voice.id);
    void el.play().catch(() => setPlaying(null));
  };

  const pick = (voice: VoiceListing) => {
    setSelectedId(voice.id);
    setChosen(voice);
  };

  const toggleSave = async (voice: VoiceListing) => {
    if (saving.has(voice.id)) return;
    const wasSaved = saved.has(voice.id);
    const mark = (set: Set<string>, on: boolean) => {
      const next = new Set(set);
      if (on) next.add(voice.id);
      else next.delete(voice.id);
      return next;
    };
    setError(null);
    setSaving((s) => mark(s, true));
    setSaved((s) => mark(s, !wasSaved));
    const res = wasSaved ? await unsaveVoice(voice.id) : await saveVoice(toSaved(voice));
    setSaving((s) => mark(s, false));
    if (!res.ok) {
      setSaved((s) => mark(s, wasSaved));
      return setError(res.error);
    }
    // Taking a voice out of "Your voices" while looking at that list removes its row.
    if (wasSaved && filters.scope === "saved") setVoices((cur) => cur.filter((v) => v.id !== voice.id));
  };

  const selected = chosen ?? voices.find((v) => v.id === selectedId) ?? null;
  const filtered = Boolean(filters.search || filters.gender || filters.age || filters.accent || filters.useCase || (filters.scope === "library" && filters.language !== INITIAL.language));

  const generate = () => {
    if (!selectedId) return;
    setError(null);
    startTransition(async () => {
      audio.current?.pause();
      const res = await generateVideo(projectId, { id: selectedId, publicOwnerId: selected?.publicOwnerId ?? null, name: selected?.name });
      if (res.ok) router.push(`/app/projects/${projectId}`);
      else setError(res.error);
    });
  };

  return (
    <div>
      <div role="tablist" aria-label="Where to look" className="flex gap-2">
        {(
          [
            ["library", "All voices"],
            ["default", "Default"],
            ["saved", "Your voices"],
          ] as const
        ).map(([scope, label]) => (
          <Button key={scope} role="tab" aria-selected={filters.scope === scope} variant={filters.scope === scope ? "default" : "outline"} size="sm" onClick={() => set("scope", scope)}>
            {label}
          </Button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search voices" className="pl-10" aria-label="Search voices" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Select label="Use" value={filters.useCase} onChange={(v) => set("useCase", v)}>
            <option value="">Any</option>
            {USE_CASES.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Select>
          <Select label="Gender" value={filters.gender} onChange={(v) => set("gender", v)}>
            <option value="">Any</option>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {pretty(g)}
              </option>
            ))}
          </Select>
          <Select label="Accent" value={filters.accent} onChange={(v) => set("accent", v)}>
            <option value="">Any</option>
            {ACCENTS.map((a) => (
              <option key={a} value={a}>
                {pretty(a)}
              </option>
            ))}
          </Select>
          <Select label="Age" value={filters.age} onChange={(v) => set("age", v)}>
            <option value="">Any</option>
            {AGES.map((a) => (
              <option key={a} value={a}>
                {pretty(a)}
              </option>
            ))}
          </Select>
          {filters.scope === "library" && (
            <Select label="Language" value={filters.language} onChange={(v) => set("language", v)}>
              <option value="">Any</option>
              {LANGUAGES.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          )}
          {filters.scope === "library" && (
            <Select label="Sort by" value={filters.sort} onChange={(v) => set("sort", v as VoiceSort)}>
              {SORTS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </Select>
          )}
        </div>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{loading && voices.length === 0 ? "Loading voices…" : total !== null ? `${total.toLocaleString()} voices` : `${voices.length} voices`}</span>
          {filtered && (
            <button
              type="button"
              className="font-semibold underline underline-offset-4 hover:text-foreground"
              onClick={() => {
                setSearch("");
                setFilters((f) => ({ ...INITIAL, scope: f.scope, sort: f.sort }));
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      <ul className={cn("mt-2 space-y-2 transition-opacity", loading && voices.length > 0 && page === 0 && "opacity-50")}>
        {voices.map((voice) => {
          const isSelected = voice.id === selectedId;
          const isSaved = saved.has(voice.id);
          const tags = [voice.gender, voice.accent, voice.age, voice.useCase ? (USE_CASE_LABEL.get(voice.useCase) ?? pretty(voice.useCase)) : null, voice.descriptive]
            .filter((t): t is string => Boolean(t))
            .map(pretty);
          return (
            <li key={voice.id} className={cn("flex items-center gap-3 rounded-lg border-2 bg-card p-3 sm:gap-4 sm:p-4", isSelected ? "border-foreground" : "border-input")}>
              <Button
                variant="outline"
                size="icon"
                className="shrink-0"
                disabled={!voice.previewUrl}
                onClick={() => togglePreview(voice)}
                aria-label={voice.previewUrl ? `${playing === voice.id ? "Pause" : "Play"} a sample of ${voice.name}` : `No sample for ${voice.name}`}
              >
                {playing === voice.id ? <Pause aria-hidden /> : <Play aria-hidden />}
              </Button>

              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-black leading-tight">
                  <span className="truncate">{voice.name}</span>
                  {recommendedIds.includes(voice.id) && (
                    <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-brand-foreground">Recommended</span>
                  )}
                </p>
                {voice.description && <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">{voice.description.split("\n")[0]}</p>}
                {tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {tags.map((t) => (
                      <span key={t} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={saving.has(voice.id)}
                  onClick={() => void toggleSave(voice)}
                  aria-pressed={isSaved}
                  aria-label={isSaved ? `Remove ${voice.name} from your voices` : `Save ${voice.name} to your voices`}
                >
                  <Bookmark className={isSaved ? "fill-current" : ""} aria-hidden />
                  {isSaved ? "Saved" : "Save"}
                </Button>
                <Button variant={isSelected ? "default" : "outline"} size="sm" onClick={() => pick(voice)} aria-pressed={isSelected}>
                  {isSelected ? <Check aria-hidden /> : null}
                  {isSelected ? "Picked" : "Pick"}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      {!loading && !loadError && voices.length === 0 && (
        <p className="mt-4 rounded-lg border-2 border-dashed border-input p-6 text-muted-foreground">
          {filters.scope === "saved" && !filtered ? "Voices you save show up here." : "No voices match. Try fewer filters."}
        </p>
      )}
      {loadError && (
        <p role="alert" className="mt-4 text-sm font-semibold text-destructive">
          {loadError}{" "}
          <button type="button" className="underline underline-offset-4" onClick={() => void load(filters, page)}>
            Try again
          </button>
        </p>
      )}
      {loading && voices.length > 0 && page > 0 && (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading more…
        </p>
      )}
      {hasMore && !loading && (
        <div className="mt-4 flex justify-center">
          <Button variant="outline" onClick={() => void load(filters, page + 1)}>
            Show more voices
          </Button>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button asChild variant="ghost" size="sm">
              <Link href={`/app/projects/${projectId}/style`}>
                <ArrowLeft aria-hidden /> Back
              </Link>
            </Button>
            <div className="min-w-0 text-sm">
              <p className="truncate font-bold">{selectedId ? (selected ? `Voice: ${selected.name}` : "Voice picked") : "No voice picked yet"}</p>
              {error && (
                <p role="alert" className="text-xs font-semibold text-destructive">
                  {error}
                </p>
              )}
            </div>
          </div>
          <Button variant="brand" size="lg" disabled={!selectedId || pending} onClick={generate}>
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {pending ? "Starting…" : "Generate video"}
          </Button>
        </div>
      </div>
    </div>
  );
}
