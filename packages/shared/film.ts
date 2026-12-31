// A narrated video is a FILM: Claude builds it in code, scene by scene, in a folder of its own (workers/render/src/film,
// packages/film-kit). What the rest of the app reads is an ordinary shot list with a `film` marker, made from the
// builder's own list of shots, so Review, notes, versions and the calendar work the same as for any other video.
import { z } from "zod";
import { HookLetterSchema, Id, type HookLetter } from "./schemas/db/common";
import { FPS, HEIGHT, WIDTH, ShotListSchema, type ShotList } from "./schemas/shotlist/shotlist";
import { HOOK_LETTERS, hookPart } from "./schemas/shotlist/parts";

/** The looks a film can be built in: the folders of packages/film-kit/looks, by the slug of the gallery style that offers it. */
export const FILM_LOOKS = [
  "style-short", "mid-century", "impasto", "existential", "rubber-hose", "paper-pop-up", "stick-figure", "retro-anime",
  "watercolor", "woodblock", "folk-art", "light-painting", "paper-cutout", "collage", "paper-diorama",
] as const;
export const FilmLookSchema = z.enum(FILM_LOOKS);
export type FilmLook = z.infer<typeof FilmLookSchema>;

/** The look for a style, or null when films are not built in it. The style is the client's choice: never put another in its place. */
export const filmLookOf = (styleSlug: string | null | undefined): FilmLook | null => FilmLookSchema.safeParse(styleSlug).data ?? null;

/** The styles to offer for a narrated video: only the ones that have proven they come out well. */
export const filmStyles = <T extends { slug: string }>(rows: readonly T[]): T[] => rows.filter((r) => FilmLookSchema.safeParse(r.slug).success);

/** What a render job asks of the film builder. Without it the job draws a shot list (spec ads, and finals of videos from before films). */
export const FilmWorkSchema = z.discriminatedUnion("do", [
  /** `note_ids`: what the client said about a video from before films, which this one replaces. */
  z.object({ do: z.literal("build"), look: FilmLookSchema, hook: HookLetterSchema, note_ids: z.array(Id).max(200).default([]) }),
  z.object({ do: z.literal("revise"), look: FilmLookSchema, hook: HookLetterSchema, from_version: z.number().int().min(1), note_ids: z.array(Id).min(1).max(200) }),
  z.object({ do: z.literal("final"), look: FilmLookSchema, hook: HookLetterSchema }),
]);
export type FilmWork = z.infer<typeof FilmWorkSchema>;

/** `shots.json`: what the builder says is on screen, in seconds of the finished film. */
export const FilmShotSchema = z.object({ id: z.string().trim().min(1).max(60), start: z.number().min(0), end: z.number().min(0), what: z.string().trim().min(1).max(300) });
export type FilmShot = z.infer<typeof FilmShotSchema>;
/** A word of the narration in the finished film; `p` is the punctuation after it. */
export const FilmWordSchema = z.object({ w: z.string().min(1), s: z.number(), e: z.number(), p: z.string().default("") });
export type FilmWord = z.infer<typeof FilmWordSchema>;
export const FilmWordsSchema = z.array(FilmWordSchema).min(1);
/** What the kit's scan.py says about a finished film. */
export const FilmScanSchema = z.object({ problems: z.array(z.string()) });

/** Two shots may miss each other by this much (rounding); a bigger hole means the list is wrong. */
const GAP_S = 0.12;
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "shot";

/** The builder's shots with unique ids and shared edges, or null when they do not cover the film. */
export function tidyShots(raw: unknown, seconds: number): FilmShot[] | null {
  const parsed = z.array(FilmShotSchema).min(1).max(200).safeParse(raw);
  if (!parsed.success) return null;
  const shots = [...parsed.data].sort((a, b) => a.start - b.start);
  const last = shots.length - 1;
  const fits = shots[0]!.start <= GAP_S && Math.abs(shots[last]!.end - seconds) <= 0.5 && shots.every((s, i) => i === last || Math.abs(shots[i + 1]!.start - s.end) <= GAP_S);
  if (!fits) return null;
  const tidy = shots.map((s, i) => ({ id: `${String(i + 1).padStart(2, "0")}-${slug(s.id)}`, start: i ? s.start : 0, end: i === last ? seconds : shots[i + 1]!.start, what: s.what }));
  return tidy.every((s) => Math.round(s.end * FPS) > Math.round(s.start * FPS)) ? tidy : null;
}

/** One shot per sentence, from the words: for a builder that forgot its list. A good film is never thrown away for that. */
export function sentenceShots(words: readonly FilmWord[], seconds: number): FilmShot[] {
  const sentences = words.reduce<FilmWord[][]>((out, w, i) => {
    const fresh = i === 0 || /[.?!…]$/.test(words[i - 1]!.p);
    return fresh ? [...out, [w]] : [...out.slice(0, -1), [...out[out.length - 1]!, w]];
  }, []);
  const starts = sentences.map((s, i) => (i ? s[0]!.s : 0));
  return sentences.map((s, i) => ({ id: `${String(i + 1).padStart(2, "0")}-line`, start: starts[i]!, end: starts[i + 1] ?? seconds, what: s.map((w) => w.w + w.p).join(" ").slice(0, 300) }));
}

/** The film as a shot list. Its hook ends at the cut nearest the end of the hook's words, so no shot belongs to two parts. */
export function filmShotList(film: { look: FilmLook; hook: HookLetter; seconds: number; shots: readonly FilmShot[]; words: readonly FilmWord[]; hookWords: number }): ShotList {
  const total = Math.round(film.seconds * FPS);
  const hookEnds = film.words[Math.max(0, Math.min(film.hookWords, film.words.length) - 1)]?.e ?? 0;
  const cuts = film.shots.map((s) => Math.round(s.end * FPS));
  const H = cuts.reduce((best, c) => (Math.abs(c - hookEnds * FPS) < Math.abs(best - hookEnds * FPS) ? c : best), cuts[0] ?? total);
  const at = (frame: number) => frame / FPS;
  const part = hookPart(film.hook);
  const letters = HOOK_LETTERS.slice(0, HOOK_LETTERS.indexOf(film.hook) + 1);
  return ShotListSchema.parse({
    style: film.look,
    film: { look: film.look, hook: film.hook },
    fps: FPS, width: WIDTH, height: HEIGHT,
    hookLength: Object.fromEntries(letters.map((l) => [l, H])),
    bodyStart: H,
    shots: film.shots.map((s) => {
      const [a, b] = [Math.round(s.start * FPS), Math.round(s.end * FPS)];
      const inHook = b <= H;
      return {
        id: s.id, part: inHook ? part : "body", start: at(inHook ? a : a - H), end: at(inHook ? b : b - H),
        set: "film", light: "film", cast: [], camera: { move: "film", framing: "medium", intensity: 0 }, what: s.what,
      };
    }),
    captions: film.words.map((w) => {
      const s = Math.max(0, w.s), inHook = Math.round(s * FPS) < H;
      const from = inHook ? 0 : at(H);
      return { w: w.w + w.p, s: Math.max(0, s - from), e: Math.max(0, s - from, w.e - from), part: inHook ? part : "body" };
    }),
    music: { trackId: "film", gainDb: 0 },
    sfx: [],
  });
}
