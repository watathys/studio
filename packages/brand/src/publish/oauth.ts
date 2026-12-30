import { PLATFORM_LABELS, type Platform } from "@lore/shared";
import type { SocialEnv } from "@lore/shared/env";
import { PublishError } from "./adapter";
import { reach, readJson, REQUEST_TIMEOUT_MS, type Json } from "./http";

/** Our app's own id and secret with a platform. */
export type OAuthClient = { id: string; secret: string };
export type Tokens = { accessToken: string; refreshToken: string | null; expiresAt: string | null };
type Options = { fetch?: typeof fetch; now?: () => Date };

/** Our keys for a platform, or null when it is not set up on this deployment. */
export function oauthClient(platform: Platform, env: SocialEnv): OAuthClient | null {
  const [id, secret] = {
    instagram: [env.INSTAGRAM_APP_ID, env.INSTAGRAM_APP_SECRET],
    tiktok: [env.TIKTOK_CLIENT_KEY, env.TIKTOK_CLIENT_SECRET],
    youtube: [env.YOUTUBE_CLIENT_ID, env.YOUTUBE_CLIENT_SECRET],
  }[platform];
  return id && secret ? { id, secret } : null;
}

const AUTHORIZE: Readonly<Record<Platform, { url: string; idKey: string; scopes: string; extra?: Record<string, string> }>> = {
  instagram: { url: "https://www.instagram.com/oauth/authorize", idKey: "client_id", scopes: "instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights" },
  tiktok: { url: "https://www.tiktok.com/v2/auth/authorize/", idKey: "client_key", scopes: "user.info.basic,user.info.profile,user.info.stats,video.publish,video.list" },
  youtube: {
    url: "https://accounts.google.com/o/oauth2/v2/auth",
    idKey: "client_id",
    scopes: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly",
    // Without these two Google gives a sign-in that ends after an hour.
    extra: { access_type: "offline", prompt: "consent" },
  },
};
const TOKEN_URL = { tiktok: "https://open.tiktokapis.com/v2/oauth/token/", youtube: "https://oauth2.googleapis.com/token" } as const;

/** Where the founder signs in and says yes. */
export function authorizeUrl(platform: Platform, input: { clientId: string; redirectUri: string; state: string }): string {
  const a = AUTHORIZE[platform];
  const url = new URL(a.url);
  const params = { [a.idKey]: input.clientId, redirect_uri: input.redirectUri, response_type: "code", scope: a.scopes, state: input.state, ...a.extra };
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  return url.toString();
}

/** Swaps the one-time code from the sign-in for tokens. */
export async function exchangeCode(platform: Platform, client: OAuthClient, input: { code: string; redirectUri: string }, opts: Options = {}): Promise<Tokens> {
  const code = input.code.replace(/#_$/, ""); // Instagram adds these two characters
  const form = { grant_type: "authorization_code", code, redirect_uri: input.redirectUri };
  if (platform !== "instagram") return tokensFrom(platform, await post(platform, TOKEN_URL[platform], { ...clientFields(platform, client), ...form }, opts), null, opts);

  const short = await post("instagram", "https://api.instagram.com/oauth/access_token", { ...clientFields("instagram", client), ...form }, opts);
  const first = (Array.isArray(short.data) ? short.data[0] : short) as Json | undefined;
  if (typeof first?.access_token !== "string") throw refused("instagram");
  // That one lasts an hour. This one lasts about sixty days and can be renewed.
  const q = { grant_type: "ig_exchange_token", client_secret: client.secret, access_token: first.access_token };
  return tokensFrom("instagram", await get("https://graph.instagram.com/access_token", q, opts), null, opts);
}

/** A new access token before the old one runs out. `needsReconnect` when the platform does not accept the sign-in any more. */
export async function refreshTokens(platform: Platform, client: OAuthClient | null, now: Tokens, opts: Options = {}): Promise<Tokens> {
  if (platform === "instagram") {
    return tokensFrom("instagram", await get("https://graph.instagram.com/refresh_access_token", { grant_type: "ig_refresh_token", access_token: now.accessToken }, opts), null, opts);
  }
  if (!client || !now.refreshToken) throw refused(platform);
  const json = await post(platform, TOKEN_URL[platform], { ...clientFields(platform, client), grant_type: "refresh_token", refresh_token: now.refreshToken }, opts);
  return tokensFrom(platform, json, now.refreshToken, opts);
}

const clientFields = (platform: Platform, client: OAuthClient): Record<string, string> => ({ [AUTHORIZE[platform].idKey]: client.id, client_secret: client.secret });

const refused = (platform: Platform) => new PublishError(`${PLATFORM_LABELS[platform]} did not accept the sign-in. Connect the account again.`, { needsReconnect: true });

async function answer(platform: Platform, request: () => Promise<Response>): Promise<Json> {
  const res = await reach(PLATFORM_LABELS[platform], request);
  const json = await readJson(res);
  if (res.status >= 500 || res.status === 429) throw new PublishError(`${PLATFORM_LABELS[platform]} could not be reached. Try again in a minute.`, { retryable: true });
  // TikTok answers 200 with an error inside.
  if (!res.ok || json.error) throw refused(platform);
  return json;
}

const post = (platform: Platform, url: string, form: Record<string, string>, opts: Options): Promise<Json> =>
  answer(platform, () =>
    (opts.fetch ?? fetch)(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form).toString(), signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }),
  );

const get = (url: string, query: Record<string, string>, opts: Options): Promise<Json> =>
  answer("instagram", () => (opts.fetch ?? fetch)(`${url}?${new URLSearchParams(query)}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }));

function tokensFrom(platform: Platform, json: Json, oldRefresh: string | null, opts: Options): Tokens {
  if (typeof json.access_token !== "string" || !json.access_token) throw refused(platform);
  const seconds = Number(json.expires_in);
  const now = (opts.now ?? (() => new Date()))().getTime();
  return {
    accessToken: json.access_token,
    // TikTok gives a new one every time, and only the newest works. Google gives one once.
    refreshToken: typeof json.refresh_token === "string" ? json.refresh_token : oldRefresh,
    expiresAt: Number.isFinite(seconds) && seconds > 0 ? new Date(now + seconds * 1000).toISOString() : null,
  };
}

/** Renews sign-ins with this deployment's keys. Hand it to `brandStores`. */
export const tokenRefresher =
  (env: SocialEnv) =>
  (platform: Platform, tokens: Tokens): Promise<Tokens> =>
    refreshTokens(platform, oauthClient(platform, env), tokens);
