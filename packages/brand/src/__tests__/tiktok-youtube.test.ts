import { PostOptionsSchema } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { authorizeUrl, exchangeCode, oauthClient, refreshTokens, TikTokAdapter, YouTubeAdapter, type PublishRequest } from "../publish";
import { isWaiting } from "../supabase/waiting-scripts";

type Call = { method: string; url: string; headers: Headers; body: unknown };
type Answer = { status?: number; json?: unknown; headers?: Record<string, string>; bytes?: number } | Error;

/** Answers by the first key the address contains. A list answers one after the other; the last one stays. */
function web(routes: Record<string, Answer | Answer[]>) {
  const calls: Call[] = [];
  const f = (async (input: string | URL, init: RequestInit = {}) => {
    const url = String(input);
    calls.push({ method: init.method ?? "GET", url, headers: new Headers(init.headers), body: init.body });
    const key = Object.keys(routes).find((k) => url.includes(k));
    if (!key) throw new Error(`no answer for ${url}`);
    const route = routes[key]!;
    const a = Array.isArray(route) ? (route.length > 1 ? route.shift()! : route[0]!) : route;
    if (a instanceof Error) throw a;
    return new Response(a.bytes ? new Uint8Array(a.bytes) : JSON.stringify(a.json ?? {}), { status: a.status ?? 200, headers: a.headers });
  }) as typeof fetch;
  const to = (part: string) => calls.filter((c) => c.url.includes(part));
  return { f, calls, to };
}

const VIDEO = "https://files.example/final.mp4";
const saved: string[] = [];
const req = (platform: "tiktok" | "youtube", over: Partial<PublishRequest> = {}): PublishRequest => ({
  account: { id: "a", platform, externalId: "x", handle: "kazzi", accessToken: "tok" },
  videoUrl: VIDEO,
  title: "Which <syrup> first?",
  caption: "Which syrup first? #dirtysoda",
  trial: false,
  options: PostOptionsSchema.parse({ privacy: "PUBLIC_TO_EVERYONE", allow_comments: true }),
  idempotencyKey: "post-1",
  saveProgress: async (t) => void saved.push(t),
  ...over,
});
const json = (c: Call | undefined) => JSON.parse(String(c?.body)) as Record<string, Record<string, unknown>>;

describe("TikTok", () => {
  const creator = { json: { data: { creator_username: "kazzi", privacy_level_options: ["PUBLIC_TO_EVERYONE", "SELF_ONLY"], comment_disabled: false, duet_disabled: true, stitch_disabled: false, max_video_post_duration_sec: 600 }, error: { code: "ok" } } };
  const init = { json: { data: { publish_id: "v_pub~1", upload_url: "https://upload.tiktok.example/u" }, error: { code: "ok" } } };
  const done = { json: { data: { status: "PUBLISH_COMPLETE", publicaly_available_post_id: ["777"] }, error: { code: "ok" } } };
  const adapter = (f: typeof fetch) => new TikTokAdapter({ fetch: f, sleep: async () => undefined, maxPolls: 3 });
  const routes = (over: Record<string, Answer | Answer[]> = {}) => ({ creator_info: creator, "video/init": init, "status/fetch": done, "upload.tiktok": { status: 201 }, "final.mp4": { bytes: 25_000_000 }, ...over });

  it("asks what the account may do, sends the video in pieces, and waits for it", async () => {
    saved.length = 0;
    const w = web(routes({ "status/fetch": [{ json: { data: { status: "PROCESSING_UPLOAD" }, error: { code: "ok" } } }, done] }));
    expect(await adapter(w.f).publish(req("tiktok"))).toEqual({ externalId: "777" });
    const body = json(w.to("video/init")[0]);
    expect(body.post_info).toMatchObject({ privacy_level: "PUBLIC_TO_EVERYONE", disable_comment: false, disable_duet: true, disable_stitch: true, brand_content_toggle: false });
    expect(body.source_info).toEqual({ source: "FILE_UPLOAD", video_size: 25_000_000, chunk_size: 10_000_000, total_chunk_count: 2 });
    expect(w.to("upload.tiktok").map((c) => c.headers.get("content-range"))).toEqual(["bytes 0-9999999/25000000", "bytes 10000000-24999999/25000000"]);
    expect(saved).toEqual(["v_pub~1"]);
  });

  it("never sends a video twice: a later attempt looks at the first one", async () => {
    const w = web(routes());
    expect(await adapter(w.f).publish(req("tiktok", { resumeToken: "v_pub~1" }))).toEqual({ externalId: "777" });
    expect(w.to("video/init")).toHaveLength(0);
  });

  it("keeps a post id that is too large for a JavaScript number exact", async () => {
    const f = (async () => new Response('{"data":{"status":"PUBLISH_COMPLETE","publicaly_available_post_id":[7467512345678901234]},"error":{"code":"ok"}}')) as typeof fetch;
    expect(await adapter(f).publish(req("tiktok", { resumeToken: "v_pub~1" }))).toEqual({ externalId: "7467512345678901234" });
  });

  it("starts over when TikTok says the first attempt failed", async () => {
    const w = web(routes({ "status/fetch": [{ json: { data: { status: "FAILED", fail_reason: "internal" }, error: { code: "ok" } } }, done] }));
    await adapter(w.f).publish(req("tiktok", { resumeToken: "old" }));
    expect(w.to("video/init")).toHaveLength(1);
  });

  it("keeps its place when TikTok is slow", async () => {
    const w = web(routes({ "status/fetch": { json: { data: { status: "PROCESSING_UPLOAD" }, error: { code: "ok" } } } }));
    await expect(adapter(w.f).publish(req("tiktok"))).rejects.toMatchObject({ retryable: true, resumeToken: "v_pub~1" });
  });

  it("refuses an audience the account does not offer, before sending anything", async () => {
    const w = web(routes());
    await expect(adapter(w.f).publish(req("tiktok", { options: PostOptionsSchema.parse({ privacy: "MUTUAL_FOLLOW_FRIENDS" }) }))).rejects.toMatchObject({ retryable: false, message: expect.stringContaining("audience") });
    expect(w.to("video/init")).toHaveLength(0);
  });

  it.each([
    ["access_token_invalid", 401, { needsReconnect: true }],
    ["rate_limit_exceeded", 429, { retryable: true }],
    ["unaudited_client_can_only_post_to_private_accounts", 403, { retryable: false, message: expect.stringContaining("approves our app") }],
  ])("explains %s", async (code, status, want) => {
    const w = web(routes({ "video/init": { status, json: { error: { code, message: "no" } } } }));
    await expect(adapter(w.f).publish(req("tiktok"))).rejects.toMatchObject(want);
  });

  it("reads numbers and whose account it is", async () => {
    const w = web({
      "video/query": { json: { data: { videos: [{ id: "777", view_count: 90, like_count: 8, comment_count: 2, share_count: 1 }] }, error: { code: "ok" } } },
      "user/info": { json: { data: { user: { open_id: "o1", username: "kazzi", follower_count: 12 } }, error: { code: "ok" } } },
    });
    expect(await adapter(w.f).fetchPostMetrics(req("tiktok").account, "777")).toEqual({ views: 90, likes: 8, comments: 2, shares: 1, saves: 0 });
    expect(await adapter(w.f).verifyAccount("tok")).toEqual({ externalId: "o1", handle: "kazzi", followers: 12 });
  });
});

describe("YouTube", () => {
  const routes = (over: Record<string, Answer | Answer[]> = {}) => ({ "uploadType=resumable": { headers: { location: "https://up.google.example/s1" } }, "up.google": { status: 201, json: { id: "yt1" } }, "final.mp4": { bytes: 1000 }, ...over });

  it("uploads, with a title YouTube accepts", async () => {
    saved.length = 0;
    const w = web(routes());
    expect(await new YouTubeAdapter({ fetch: w.f }).publish(req("youtube"))).toMatchObject({ externalId: "yt1" });
    const body = json(w.to("uploadType")[0]);
    expect(body.snippet).toEqual({ title: "Which syrup first?", description: "Which syrup first? #dirtysoda" });
    expect(body.status).toEqual({ privacyStatus: "public", selfDeclaredMadeForKids: false });
    expect(saved).toEqual(["https://up.google.example/s1"]);
  });

  it("carries on where the first upload stopped", async () => {
    const w = web(routes({ "up.google": [{ status: 308, headers: { range: "bytes=0-399" } } as Answer, { status: 201, json: { id: "yt1" } }] }));
    // `Response` does not allow a body on 308 in some runtimes, so the answer carries only headers.
    await new YouTubeAdapter({ fetch: w.f }).publish(req("youtube", { resumeToken: "https://up.google.example/s1" }));
    expect(w.to("up.google").map((c) => c.headers.get("content-range"))).toEqual(["bytes */1000", "bytes 400-999/1000"]);
    expect(w.to("uploadType")).toHaveLength(0);
  });

  it("does not post again when the first upload went through", async () => {
    const w = web(routes());
    expect(await new YouTubeAdapter({ fetch: w.f }).publish(req("youtube", { resumeToken: "https://up.google.example/s1" }))).toEqual({ externalId: "yt1" });
    expect(w.to("up.google")).toHaveLength(1);
  });

  it("starts over when YouTube has dropped the upload", async () => {
    const w = web(routes({ "up.google": [{ status: 404 }, { status: 201, json: { id: "yt2" } }] }));
    expect(await new YouTubeAdapter({ fetch: w.f }).publish(req("youtube", { resumeToken: "https://up.google.example/old" }))).toMatchObject({ externalId: "yt2" });
  });

  it.each([
    [401, "authError", { needsReconnect: true }],
    [403, "quotaExceeded", { retryable: false, message: expect.stringContaining("used up for today") }],
    [503, "backendError", { retryable: true }],
  ])("explains %i %s", async (status, reason, want) => {
    const w = web(routes({ "uploadType=resumable": { status, json: { error: { message: "no", errors: [{ reason }] } } } }));
    await expect(new YouTubeAdapter({ fetch: w.f }).publish(req("youtube"))).rejects.toMatchObject(want);
  });

  it("reads numbers and the channel, and says when there is none", async () => {
    const w = web({ "/videos?": { json: { items: [{ statistics: { viewCount: "50", likeCount: "4" } }] } }, "/channels?": [{ json: { items: [{ id: "UC1", snippet: { title: "Kazzi", customUrl: "@kazzi" }, statistics: { subscriberCount: "7" } }] } }, { json: { items: [] } }] });
    const yt = new YouTubeAdapter({ fetch: w.f });
    expect(await yt.fetchPostMetrics(req("youtube").account, "yt1")).toEqual({ views: 50, likes: 4, comments: 0, shares: 0, saves: 0 });
    expect(await yt.verifyAccount("tok")).toEqual({ externalId: "UC1", handle: "kazzi", followers: 7 });
    await expect(yt.verifyAccount("tok")).rejects.toThrow(/no YouTube channel/);
  });
});

describe("signing in to a platform", () => {
  const client = { id: "our-id", secret: "our-secret" };
  const now = () => new Date("2026-12-23T00:00:00Z");
  const code = { code: "abc#_", redirectUri: "https://lore.test/api/social/callback/instagram" };

  it("sends the founder to the platform with our id and a state", () => {
    const tiktok = new URL(authorizeUrl("tiktok", { clientId: "k", redirectUri: "https://lore.test/cb", state: "s" }));
    expect(Object.fromEntries(tiktok.searchParams)).toMatchObject({ client_key: "k", state: "s", response_type: "code" });
    const google = new URL(authorizeUrl("youtube", { clientId: "k", redirectUri: "https://lore.test/cb", state: "s" }));
    expect(Object.fromEntries(google.searchParams)).toMatchObject({ access_type: "offline", prompt: "consent" });
  });

  it("swaps an Instagram code for a sign-in of sixty days", async () => {
    const w = web({ "api.instagram.com": { json: { data: [{ access_token: "short", user_id: "1" }] } }, "graph.instagram.com/access_token": { json: { access_token: "long", expires_in: 86_400 } } });
    expect(await exchangeCode("instagram", client, code, { fetch: w.f, now })).toEqual({ accessToken: "long", refreshToken: null, expiresAt: "2026-12-24T00:00:00.000Z" });
    expect(new URLSearchParams(String(w.calls[0]!.body)).get("code")).toBe("abc");
  });

  it("keeps TikTok's newest refresh token, and Google's only one", async () => {
    const old = { accessToken: "a", refreshToken: "r1", expiresAt: null };
    const w = web({ tiktok: { json: { access_token: "b", refresh_token: "r2", expires_in: 60 } }, google: { json: { access_token: "c", expires_in: 60 } } });
    expect(await refreshTokens("tiktok", client, old, { fetch: w.f, now })).toMatchObject({ accessToken: "b", refreshToken: "r2" });
    expect(await refreshTokens("youtube", client, old, { fetch: w.f, now })).toMatchObject({ accessToken: "c", refreshToken: "r1" });
  });

  it("asks to connect again when the sign-in was withdrawn, but not when the platform is down", async () => {
    const old = { accessToken: "a", refreshToken: "r1", expiresAt: null };
    await expect(refreshTokens("youtube", client, old, { fetch: web({ google: { status: 400, json: { error: "invalid_grant" } } }).f })).rejects.toMatchObject({ needsReconnect: true });
    await expect(refreshTokens("tiktok", client, old, { fetch: web({ tiktok: { json: { error: "invalid_grant" } } }).f })).rejects.toMatchObject({ needsReconnect: true });
    await expect(refreshTokens("youtube", client, old, { fetch: web({ google: { status: 503 } }).f })).rejects.toMatchObject({ retryable: true, needsReconnect: false });
  });

  it("only offers a platform that has both keys", () => {
    expect(oauthClient("tiktok", { TIKTOK_CLIENT_KEY: "k" })).toBeNull();
    expect(oauthClient("tiktok", { TIKTOK_CLIENT_KEY: "k", TIKTOK_CLIENT_SECRET: "s" })).toEqual({ id: "k", secret: "s" });
  });
});

describe("approved ideas nobody is writing", () => {
  const item = { brand_id: "b", updated_at: "2026-12-23T10:00:00Z" };
  it.each([
    [undefined, true],
    [{ status: "running", created_at: "2026-12-23T09:00:00Z" }, false],
    [{ status: "queued", created_at: "2026-12-23T11:00:00Z" }, false],
    [{ status: "succeeded", created_at: "2026-12-23T11:00:00Z" }, true],
    [{ status: "failed", created_at: "2026-12-23T09:00:00Z" }, true],
    [{ status: "failed", created_at: "2026-12-23T11:00:00Z" }, false],
  ])("last run %o: %s", (run, want) => {
    expect(isWaiting(item, run)).toBe(want);
  });
});
