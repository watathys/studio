import {
  PublishError,
  type AccountIdentity,
  type AccountStats,
  type PostMetrics,
  type PublishAccount,
  type PublishAdapter,
  type PublishRequest,
  type PublishResult,
} from "./adapter";

type Json = Record<string, unknown>;

export type InstagramOptions = {
  /** Graph API version, `v26.0`. */
  version: string;
  fetch?: typeof fetch;
  /** Replaced in tests so polling does not wait. */
  sleep?: (ms: number) => Promise<void>;
  pollIntervalMs?: number;
  /** How many times to check that the video has finished processing before giving up for now. */
  maxPolls?: number;
  /** Give each request this long. */
  timeoutMs?: number;
  now?: () => Date;
};

const HOST = "https://graph.instagram.com";
/** Error codes Meta documents as "try again later": rate limits and temporary faults. */
const TRANSIENT_CODES = new Set([1, 2, 4, 17, 32, 341, 613]);
const TOKEN_CODES = new Set([102, 190]);

type ApiResult<T> = { ok: true; status: number; body: T } | { ok: false; status: number; message: string; code?: number; transient: boolean };

/**
 * Posts reels through the Instagram Platform's content publishing API (an Instagram Login token for a professional
 * account): create a media container from a video URL, wait until it has processed, publish it. Trial reels add
 * `trial_params`; graduation to followers is left to the founder (the API has no call for it).
 */
export class InstagramGraphAdapter implements PublishAdapter {
  readonly name = "instagram";
  private readonly f: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => Date;

  constructor(private readonly opts: InstagramOptions) {
    this.f = opts.fetch ?? fetch;
    this.sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.now = opts.now ?? (() => new Date());
  }

  private url(path: string, query: Record<string, string> = {}): string {
    const u = new URL(`${HOST}/${this.opts.version}/${path.replace(/^\//, "")}`);
    for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
    return u.toString();
  }

  private async call<T = Json>(token: string, method: "GET" | "POST", path: string, params: Record<string, string> = {}): Promise<ApiResult<T>> {
    const headers: Record<string, string> = { authorization: `Bearer ${token}` };
    let url = this.url(path);
    let body: string | undefined;
    if (method === "GET") url = this.url(path, params);
    else {
      body = new URLSearchParams(params).toString();
      headers["content-type"] = "application/x-www-form-urlencoded";
    }
    const res = await this.f(url, { method, headers, body, signal: AbortSignal.timeout(this.opts.timeoutMs ?? 30_000) });
    const json = (await res.json().catch(() => ({}))) as Json;
    if (res.ok) return { ok: true, status: res.status, body: json as T };
    const err = (json.error ?? {}) as { message?: string; code?: number; is_transient?: boolean };
    return {
      ok: false,
      status: res.status,
      message: err.message ?? `Instagram answered ${res.status}`,
      code: err.code,
      transient: res.status >= 500 || res.status === 429 || err.is_transient === true || (err.code !== undefined && TRANSIENT_CODES.has(err.code)),
    };
  }

  /** Turns a failed call into the error the engine understands. */
  private fail(r: Extract<ApiResult<unknown>, { ok: false }>, extra: { resumeToken?: string; ambiguous?: boolean } = {}): PublishError {
    if (r.code !== undefined && TOKEN_CODES.has(r.code)) {
      return new PublishError("Instagram says the sign-in has expired. Connect the account again.", { needsReconnect: true, resumeToken: extra.resumeToken });
    }
    return new PublishError(`Instagram: ${r.message}`, { retryable: r.transient, ...extra });
  }

  async publish(req: PublishRequest): Promise<PublishResult> {
    const { account } = req;
    let container = req.resumeToken;

    if (container) {
      // A half-finished attempt. Look at it first: it may be done, or gone.
      const state = await this.containerStatus(account, container);
      if (state === "PUBLISHED") return this.findPublished(req);
      if (state === "EXPIRED" || state === "ERROR") container = undefined; // too old (24 h), or it can never be posted; start again
    }

    if (!container) {
      container = await this.createContainer(req);
      await req.saveProgress?.(container);
    }
    const made = container;
    try {
      return await this.finish(req, made);
    } catch (e) {
      if (e instanceof PublishError) throw e;
      // A dropped connection and the like, with a container already made: carry on from it next time.
      throw new PublishError(`Instagram: ${e instanceof Error ? e.message : "request failed"}`, { retryable: true, resumeToken: made });
    }
  }

  private async finish(req: PublishRequest, container: string): Promise<PublishResult> {
    const { account } = req;
    await this.waitUntilReady(account, container);

    const pub = await this.call<{ id?: string }>(account.accessToken, "POST", `${account.externalId}/media_publish`, { creation_id: container }).catch((e: unknown) => {
      // The request may have reached Instagram before the connection failed. Do not assume it did not post.
      throw new PublishError(`Instagram: ${e instanceof Error ? e.message : "request failed"}`, { retryable: true, resumeToken: container, ambiguous: true });
    });
    if (!pub.ok) {
      throw this.fail(pub, { resumeToken: container, ambiguous: pub.status >= 500 });
    }
    if (!pub.body.id) throw new PublishError("Instagram published without saying what it made.", { resumeToken: container, ambiguous: true });
    return { externalId: pub.body.id, permalink: await this.permalink(account, pub.body.id) };
  }

  private async createContainer(req: PublishRequest): Promise<string> {
    const params: Record<string, string> = { media_type: "REELS", video_url: req.videoUrl, ...(req.caption ? { caption: req.caption } : {}) };
    // MANUAL: the founder decides in the app when a trial reel goes out to followers.
    if (req.trial) params.trial_params = JSON.stringify({ graduation_strategy: "MANUAL" });
    const r = await this.call<{ id?: string }>(req.account.accessToken, "POST", `${req.account.externalId}/media`, params);
    if (!r.ok) throw this.fail(r);
    if (!r.body.id) throw new PublishError("Instagram did not give back a post to continue with.", { retryable: true });
    return r.body.id;
  }

  private async containerStatus(account: PublishAccount, id: string): Promise<string> {
    const r = await this.call<{ status_code?: string }>(account.accessToken, "GET", id, { fields: "status_code" });
    if (!r.ok) throw this.fail(r, { resumeToken: id });
    return r.body.status_code ?? "IN_PROGRESS";
  }

  private async waitUntilReady(account: PublishAccount, id: string): Promise<void> {
    const polls = this.opts.maxPolls ?? 72;
    for (let i = 0; i < polls; i++) {
      const state = await this.containerStatus(account, id);
      if (state === "FINISHED") return;
      if (state === "ERROR") {
        const detail = await this.call<{ status?: string }>(account.accessToken, "GET", id, { fields: "status" });
        throw new PublishError(`Instagram could not process the video${detail.ok && detail.body.status ? `: ${detail.body.status}` : "."}`);
      }
      if (state === "EXPIRED") throw new PublishError("Instagram dropped the video before it was posted. It will be tried again.", { retryable: true });
      await this.sleep(this.opts.pollIntervalMs ?? 5000);
    }
    // Still processing. Come back to the same container next time rather than uploading again.
    throw new PublishError("Instagram is still processing the video.", { retryable: true, resumeToken: id });
  }

  /** The container says PUBLISHED but we never saw the id: find the post by its caption among the latest. Without a caption, only when just one post can be it. */
  private async findPublished(req: PublishRequest): Promise<PublishResult> {
    const r = await this.call<{ data?: { id: string; caption?: string; timestamp?: string; permalink?: string }[] }>(
      req.account.accessToken,
      "GET",
      `${req.account.externalId}/media`,
      { fields: "id,caption,timestamp,permalink", limit: "15" },
    );
    if (!r.ok) throw this.fail(r, { resumeToken: req.resumeToken });
    const dayAgo = this.now().getTime() - 24 * 3600_000;
    const matches = (r.body.data ?? []).filter((m) => (m.caption ?? "") === req.caption && (!m.timestamp || Date.parse(m.timestamp) >= dayAgo));
    const match = req.caption || matches.length === 1 ? matches[0] : undefined;
    if (!match) {
      // Never guess: posting again could make a duplicate. A person looks.
      throw new PublishError("Instagram says this video was posted, but we could not find it. Check the account before posting again.");
    }
    return { externalId: match.id, permalink: match.permalink };
  }

  private async permalink(account: PublishAccount, mediaId: string): Promise<string | undefined> {
    try {
      const r = await this.call<{ permalink?: string }>(account.accessToken, "GET", mediaId, { fields: "permalink" });
      return r.ok ? r.body.permalink : undefined;
    } catch {
      return undefined; // the link is a nicety; the post is made
    }
  }

  async fetchPostMetrics(account: PublishAccount, externalId: string): Promise<PostMetrics> {
    const names = { views: "views", likes: "likes", comments: "comments", shares: "shares", saves: "saved" } as const;
    const out: PostMetrics = { views: 0, likes: 0, comments: 0, shares: 0, saves: 0 };
    let got = 0;
    let last: Extract<ApiResult<unknown>, { ok: false }> | undefined;
    // One call per metric: a post that does not support one (trial reels can lack some) must not lose the others.
    await Promise.all(
      (Object.keys(names) as (keyof typeof names)[]).map(async (key) => {
        const r = await this.call<{ data?: { values?: { value?: number }[]; total_value?: { value?: number } }[] }>(account.accessToken, "GET", `${externalId}/insights`, {
          metric: names[key],
        });
        if (!r.ok) {
          last = r;
          return;
        }
        const d = r.body.data?.[0];
        const value = d?.total_value?.value ?? d?.values?.[0]?.value;
        if (typeof value === "number" && Number.isFinite(value)) {
          out[key] = Math.max(0, Math.round(value));
          got++;
        }
      }),
    );
    if (got === 0) throw last ? this.fail(last, { }) : new PublishError("Instagram gave no numbers for that post.", { retryable: true });
    return out;
  }

  async fetchAccountStats(account: PublishAccount): Promise<AccountStats> {
    const r = await this.call<{ followers_count?: number }>(account.accessToken, "GET", account.externalId, { fields: "followers_count" });
    if (!r.ok) throw this.fail(r);
    return { followers: Math.max(0, r.body.followers_count ?? 0) };
  }

  async verifyAccount(accessToken: string): Promise<AccountIdentity> {
    const r = await this.call<{ user_id?: string; id?: string; username?: string; followers_count?: number }>(accessToken, "GET", "me", {
      fields: "user_id,username,followers_count",
    });
    if (!r.ok) throw this.fail(r);
    const externalId = r.body.user_id ?? r.body.id;
    if (!externalId || !r.body.username) throw new PublishError("That token does not belong to an Instagram professional account.");
    return { externalId, handle: r.body.username, followers: Math.max(0, r.body.followers_count ?? 0) };
  }
}
