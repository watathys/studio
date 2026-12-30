import { z } from "zod";
import { askPlatform, day, LookupError, mostWatched, type Short } from "./public-api";
import type { FetchLike } from "./elevenlabs";

/**
 * Looks at the reels of other business and creator accounts, through Meta's Business Discovery. It needs the id of an
 * Instagram professional account of our own and a Facebook sign-in for it. It gives captions and counts: not the words
 * of the comments, and not what is said in the video.
 */
const API = "https://graph.facebook.com";
const MAX_ACCOUNTS = 5;
const POSTS_PER_ACCOUNT = 30;
const MAX_REELS = 6;
const MAX_PER_ACCOUNT = 2;
const MAX_TITLE_CHARS = 150;
/** What an Instagram name can be. It goes inside the question itself, so nothing else may get in. */
const USERNAME = /^[a-z0-9._]{1,30}$/;

export type InstagramOptions = { userId: string; token: string; version: string; fetchImpl?: FetchLike };

const PostSchema = z.object({
  caption: z.string().default(""),
  media_product_type: z.string().default(""),
  timestamp: z.string(),
  permalink: z.string(),
  /** Left out for anything that is not a reel. */
  view_count: z.number().default(0),
});
const AccountSchema = z.object({ business_discovery: z.object({ media: z.object({ data: z.array(PostSchema).default([]) }).default({ data: [] }) }) });

/** The first line people read, without the hashtags. */
const firstLine = (caption: string): string =>
  (caption.split("\n").map((l) => l.replace(/#[\p{L}\p{N}_]+/gu, "").trim()).find(Boolean) ?? "").slice(0, MAX_TITLE_CHARS);

async function reelsOf(username: string, { userId, token, version, fetchImpl }: InstagramOptions): Promise<Short[]> {
  const fields = `business_discovery.username(${username}){media.limit(${POSTS_PER_ACCOUNT}){caption,media_product_type,timestamp,permalink,view_count}}`;
  const url = `${API}/${version}/${encodeURIComponent(userId)}?${new URLSearchParams({ fields })}`;
  const { business_discovery: found } = await askPlatform({ service: "Instagram", what: "an account", url, headers: { authorization: `Bearer ${token}` }, schema: AccountSchema, fetchImpl });
  return found.media.data
    .filter((p) => p.media_product_type === "REELS")
    .map((p) => ({ url: p.permalink, title: firstLine(p.caption), channel: `@${username}`, views: p.view_count, date: day(p.timestamp), lengthS: null, comments: [] }))
    .filter((s) => s.title !== "");
}

/** The most watched reels among the newest posts of these accounts. */
export async function findReels(accounts: readonly string[], options: InstagramOptions): Promise<Short[]> {
  const names = [...new Set(accounts.map((a) => a.trim().replace(/^@/, "").toLowerCase()))].filter((a) => USERNAME.test(a)).slice(0, MAX_ACCOUNTS);
  const found = await Promise.allSettled(names.map((name) => reelsOf(name, options)));
  // The team names accounts from memory, so some do not exist or are private. When none can be read, it may be our own sign-in.
  const failed = found.flatMap((f) => (f.status === "rejected" ? [f.reason as unknown] : []));
  const ours = failed.find((e) => !(e instanceof LookupError)) ?? (failed.length === names.length ? failed[0] : undefined);
  if (ours) throw ours;
  return mostWatched(found.flatMap((f) => (f.status === "fulfilled" ? f.value : [])), MAX_PER_ACCOUNT, MAX_REELS, (r) => r.channel);
}
