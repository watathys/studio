import { z } from "zod";
import { MIN_QUOTE_WORDS, words } from "../fact-check/quotes";
import type { FetchLike } from "./elevenlabs";
import { askPlatform, day, LookupError, MAX_SAID_CHARS, mostWatched, type Said, type Short } from "./public-api";

/**
 * Finds much-watched short videos and what people say under them, through YouTube's own Data API.
 *
 * YouTube's rules for this data (developers.google.com/youtube/terms/developer-policies, III.E.4): work out no numbers
 * from it, so views are passed on as YouTube gives them and never turned into a ratio or a score, and keep none of it
 * longer than 30 days, so nothing here is saved.
 */
const API = "https://www.googleapis.com/youtube/v3";
/** A project gets 100 searches a day. */
const MAX_SEARCHES = 3;
/** The most YouTube gives. It costs the same as fewer, and the first ones are often hardly watched. */
const RESULTS_PER_SEARCH = 50;
/** The most one call for video details takes. */
const MAX_IDS = 50;
/** The longest a Short can be. YouTube does not say which videos are Shorts. */
const SHORT_MAX_S = 180;
const MAX_SHORTS = 8;
const MAX_PER_CHANNEL = 2;
const COMMENTS_ASKED = 30;
const MAX_COMMENTS = 6;

/** `today` is YYYY-MM-DD. */
export type YoutubeOptions = { apiKey: string; today: string; fetchImpl?: FetchLike };

const SearchSchema = z.object({ items: z.array(z.object({ id: z.object({ videoId: z.string() }) })).default([]) });
const VideosSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string(),
        snippet: z.object({ title: z.string(), channelId: z.string(), channelTitle: z.string(), publishedAt: z.string() }),
        contentDetails: z.object({ duration: z.string().default("") }),
        /** Left out when the owner hides it. */
        statistics: z.object({ viewCount: z.coerce.number().default(0) }).default({ viewCount: 0 }),
      }),
    )
    .default([]),
});
const CommentsSchema = z.object({
  items: z
    .array(z.object({ snippet: z.object({ topLevelComment: z.object({ id: z.string(), snippet: z.object({ textDisplay: z.string(), publishedAt: z.string() }) }) }) }))
    .default([]),
});

const ask = <T>(what: string, params: Record<string, string>, schema: z.ZodType<T>, { apiKey, fetchImpl }: YoutubeOptions): Promise<T> =>
  askPlatform({ service: "YouTube", what, url: `${API}/${what}?${new URLSearchParams(params)}`, headers: { "x-goog-api-key": apiKey }, schema, fetchImpl });

const watchUrl = (id: string): string => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;

/** "PT1M5S" in seconds. 0 for a live stream, and for anything of an hour or more, which is no Short either. */
function seconds(duration: string): number {
  const [, m = "0", s = "0"] = /^PT(?:(\d+)M)?(?:(\d+)S)?$/.exec(duration) ?? [];
  return Number(m) * 60 + Number(s);
}

function yearBefore(today: string): string {
  const [year, ...rest] = today.split("-");
  // 29 February has no day a year earlier.
  return `${Number(year) - 1}-${rest.join("-").replace("02-29", "02-28")}T00:00:00Z`;
}

async function search(q: string, options: YoutubeOptions): Promise<string[]> {
  const params = {
    part: "snippet", type: "video", videoDuration: "short", safeSearch: "moderate", relevanceLanguage: "en",
    maxResults: String(RESULTS_PER_SEARCH), publishedAfter: yearBefore(options.today), q,
  };
  return (await ask("search", params, SearchSchema, options)).items.map((i) => i.id.videoId);
}

async function commentsOf(videoId: string, options: YoutubeOptions): Promise<Said[]> {
  const params = { part: "snippet", order: "relevance", textFormat: "plainText", maxResults: String(COMMENTS_ASKED), videoId };
  try {
    const { items } = await ask("commentThreads", params, CommentsSchema, options);
    return items
      .map(({ snippet: { topLevelComment: c } }) => ({
        text: c.snippet.textDisplay.replace(/\s+/g, " ").trim(),
        url: `${watchUrl(videoId)}&lc=${encodeURIComponent(c.id)}`,
        date: day(c.snippet.publishedAt),
      }))
      .filter((c) => c.text.length <= MAX_SAID_CHARS && words(c.text).length >= MIN_QUOTE_WORDS)
      .slice(0, MAX_COMMENTS);
  } catch (e: unknown) {
    // Comments are off, or the video went away since the search.
    if (e instanceof LookupError && (e.status === 403 || e.status === 404)) return [];
    throw e;
  }
}

/** The most watched short videos of the last year that these searches find, with the comments people liked most. */
export async function findShorts(searches: readonly string[], options: YoutubeOptions): Promise<Short[]> {
  const queries = [...new Set(searches.map((q) => q.trim()).filter(Boolean))].slice(0, MAX_SEARCHES);
  const found = await Promise.all(queries.map((q) => search(q, options)));
  const ids = [...new Set(found.flat())];
  const pages = Array.from({ length: Math.ceil(ids.length / MAX_IDS) }, (_, i) => ids.slice(i * MAX_IDS, (i + 1) * MAX_IDS));
  const details = await Promise.all(pages.map((page) => ask("videos", { part: "snippet,contentDetails,statistics", id: page.join(",") }, VideosSchema, options)));
  const videos = details
    .flatMap((d) => d.items)
    .map((v) => ({ ...v, views: v.statistics.viewCount, lengthS: seconds(v.contentDetails.duration) }))
    .filter((v) => v.lengthS > 0 && v.lengthS <= SHORT_MAX_S);
  return Promise.all(
    mostWatched(videos, MAX_PER_CHANNEL, MAX_SHORTS, (v) => v.snippet.channelId).map(async ({ id, snippet, views, lengthS }) => ({
      url: watchUrl(id),
      title: snippet.title,
      channel: snippet.channelTitle,
      views,
      date: day(snippet.publishedAt),
      lengthS,
      comments: await commentsOf(id, options),
    })),
  );
}
