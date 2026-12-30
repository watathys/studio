import { z } from "zod";
import { MIN_QUOTE_WORDS, words } from "../fact-check/quotes";
import type { FetchLike } from "./elevenlabs";
import { askPlatform, day, MAX_SAID_CHARS, type Said } from "./public-api";

/**
 * Finds what people said on X in the last week, through its own API. X charges for each post it returns ($0.005 on
 * 2026-12-24), so a script costs at most MAX_SEARCHES x POSTS_PER_SEARCH posts. A kept post would have to be deleted
 * when its writer deletes it, so only links are saved.
 */
const API = "https://api.x.com/2/tweets/search/recent";
const MAX_SEARCHES = 3;
/** The fewest X gives for one search. */
const POSTS_PER_SEARCH = 10;
const MAX_POSTS = 12;
/** X only finds posts that have every word, so a longer search finds nothing. */
const MAX_WORDS = 4;
/** People talking, not adverts: those carry a link. */
const ONLY_PEOPLE = "lang:en -is:retweet -is:nullcast -has:links";

export type XOptions = { token: string; fetchImpl?: FetchLike };

/** `data` is left out when nothing was found. */
const PostsSchema = z.object({ data: z.array(z.object({ id: z.string(), text: z.string(), created_at: z.string() })).default([]) });

/** Only words: anything else, such as "from:" or OR, would change what the search means. */
const plainWords = (search: string): string => search.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, " ").trim().split(/\s+/).slice(0, MAX_WORDS).join(" ");
/** Someone's name in a post is nobody's business here. */
const withoutNames = (text: string): string => text.replace(/^(@\w+\s+)+/, "").replace(/\s+/g, " ").trim();

async function search(query: string, { token, fetchImpl }: XOptions): Promise<Said[]> {
  const params = new URLSearchParams({ query: `${query} ${ONLY_PEOPLE}`, max_results: String(POSTS_PER_SEARCH), sort_order: "relevancy", "tweet.fields": "created_at" });
  const { data } = await askPlatform({ service: "X", what: "a search", url: `${API}?${params}`, headers: { authorization: `Bearer ${token}` }, schema: PostsSchema, fetchImpl });
  return data.map((p) => ({ text: withoutNames(p.text), url: `https://x.com/i/web/status/${encodeURIComponent(p.id)}`, date: day(p.created_at) }));
}

/** What people said in the last week about these searches. */
export async function findPosts(searches: readonly string[], options: XOptions): Promise<Said[]> {
  const queries = [...new Set(searches.map(plainWords).filter(Boolean))].slice(0, MAX_SEARCHES);
  const found = (await Promise.all(queries.map((q) => search(q, options)))).flat();
  return [...new Map(found.map((p) => [p.url, p])).values()]
    .filter((p) => p.text.length <= MAX_SAID_CHARS && !p.text.includes("@") && words(p.text).length >= MIN_QUOTE_WORDS)
    .slice(0, MAX_POSTS);
}
