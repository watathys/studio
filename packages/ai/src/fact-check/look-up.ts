import { findReels, type InstagramOptions } from "../clients/instagram-discovery";
import { LookupError, type Said, type Short } from "../clients/public-api";
import { findPosts, type XOptions } from "../clients/x-search";
import { findShorts, type YoutubeOptions } from "../clients/youtube";

/** What the Hook Scout wants to see. */
export type Wanted = { searches: readonly string[]; post_searches: readonly string[]; accounts: readonly string[] };
/** What the platforms gave, and which of them gave nothing and why. */
export type Found = { shorts: readonly Short[]; posts: readonly Said[]; problems: readonly string[] };
export type LookUp = (wanted: Wanted, today: string) => Promise<Found>;

/** The platforms this deployment has a key for. */
export type Platforms = { youtube?: Pick<YoutubeOptions, "apiKey" | "fetchImpl">; instagram?: InstagramOptions; x?: XOptions };

type Keys = { YOUTUBE_API_KEY?: string; INSTAGRAM_LOOKUP_USER_ID?: string; INSTAGRAM_LOOKUP_TOKEN?: string; INSTAGRAM_API_VERSION: string; X_BEARER_TOKEN?: string };

/** The platforms these settings have a key for. */
export const platformsFrom = ({ YOUTUBE_API_KEY: apiKey, INSTAGRAM_LOOKUP_USER_ID: userId, INSTAGRAM_LOOKUP_TOKEN: igToken, INSTAGRAM_API_VERSION: version, X_BEARER_TOKEN: token }: Keys): Platforms => ({
  youtube: apiKey ? { apiKey } : undefined,
  instagram: userId && igToken ? { userId, token: igToken, version } : undefined,
  x: token ? { token } : undefined,
});

type Part<T> = { items: readonly T[]; problems: readonly string[] };

/** One platform that fails takes nothing away from the others. */
async function part<T>(name: string, ask: (() => Promise<T[]>) | undefined): Promise<Part<T>> {
  if (!ask) return { items: [], problems: [] };
  try {
    const items = await ask();
    return { items, problems: items.length > 0 ? [] : [`${name} had nothing useful about this.`] };
  } catch (e: unknown) {
    if (!(e instanceof LookupError)) throw e;
    return { items: [], problems: [`${name} was left out. ${e.message}.`] };
  }
}

/** Looks on every platform there is a key for. Undefined when there is none, so nobody is asked what to look up. */
export function lookUpOn({ youtube, instagram, x }: Platforms): LookUp | undefined {
  if (!youtube && !instagram && !x) return undefined;
  return async ({ searches, post_searches, accounts }, today) => {
    const [shorts, reels, posts] = await Promise.all([
      part("YouTube", youtube && (() => findShorts(searches, { ...youtube, today }))),
      part("Instagram", instagram && (() => findReels(accounts, instagram))),
      part("X", x && (() => findPosts(post_searches, x))),
    ]);
    return { shorts: [...shorts.items, ...reels.items], posts: posts.items, problems: [...shorts.problems, ...reels.problems, ...posts.problems] };
  };
}
