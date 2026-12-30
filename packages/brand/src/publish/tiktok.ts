import { TiktokPrivacySchema, type TiktokPrivacy } from "@lore/shared";
import { PublishError, type AccountIdentity, type AccountStats, type PostMetrics, type PublishAccount, type PublishAdapter, type PublishRequest, type PublishResult } from "./adapter";
import { downloadVideo, reach, REQUEST_TIMEOUT_MS, UPLOAD_TIMEOUT_MS, wait, type HttpOptions, type Json } from "./http";

const API = "https://open.tiktokapis.com/v2";
const MB = 1_000_000;
/** TikTok takes pieces of 5 to 64 MB; the last one may be larger because it also holds what is left over. */
const CHUNK_BYTES = 10 * MB;
const MAX_CAPTION = 2200;

const RECONNECT_CODES = new Set(["access_token_invalid", "scope_not_authorized", "scope_permission_missed"]);
const RETRY_CODES = new Set(["rate_limit_exceeded", "internal_error", "internal"]);
/** What to tell the founder for refusals they can do something about. */
const PLAIN: Readonly<Record<string, string>> = {
  spam_risk_too_many_posts: "TikTok says this account has posted too many videos today. Pick another day.",
  spam_risk_user_banned_from_posting: "TikTok does not let this account post right now. Check the TikTok app.",
  spam_risk: "TikTok stopped this post as possible spam. Check the TikTok app.",
  reached_active_user_cap: "TikTok limits how many accounts can post through us today. Pick another day.",
  unaudited_client_can_only_post_to_private_accounts: 'Until TikTok approves our app, it only takes posts set to "Only you", from an account set to private.',
  privacy_level_option_mismatch: "TikTok does not offer that audience for this account any more. Schedule the video again and choose another.",
};

/** What TikTok lets this account do right now. Shown when a post is scheduled, checked again when it goes out. */
export type CreatorInfo = {
  handle: string;
  privacyOptions: TiktokPrivacy[];
  commentsOff: boolean;
  duetOff: boolean;
  stitchOff: boolean;
  maxSeconds: number | null;
};

type Status = { status?: string; fail_reason?: string; publicaly_available_post_id?: (string | number)[] };

/** TikTok sends post ids as numbers too large for JavaScript, which would round them. They are read as text. */
async function readTiktok(res: Response): Promise<Json> {
  const text = await res.text().catch(() => "");
  const exact = text.replace(/("publicaly_available_post_id"\s*:\s*\[)([^\]]*)\]/, (_, start: string, ids: string) => `${start}${ids.replace(/"?(\d+)"?/g, '"$1"')}]`);
  try {
    return JSON.parse(exact) as Json;
  } catch {
    return {};
  }
}

/** Posts through TikTok's Content Posting API (Direct Post): ask what the account may do, start a post, send the video, wait for it. */
export class TikTokAdapter implements PublishAdapter {
  readonly name = "tiktok";
  private readonly f: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly opts: HttpOptions = {}) {
    this.f = opts.fetch ?? fetch;
    this.sleep = opts.sleep ?? wait;
  }

  private async call<T>(token: string, method: "GET" | "POST", path: string, body?: Json, resumeToken?: string): Promise<T> {
    const headers: Record<string, string> = { authorization: `Bearer ${token}` };
    if (body) headers["content-type"] = "application/json; charset=UTF-8";
    const res = await reach("TikTok", () => this.f(`${API}${path}`, { method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }), resumeToken);
    const json = await readTiktok(res);
    const error = (json.error ?? {}) as { code?: string; message?: string };
    if (res.ok && (!error.code || error.code === "ok")) return (json.data ?? {}) as T;
    throw refusal(error.code ?? "", error.message ?? `TikTok answered ${res.status}`, res.status, resumeToken);
  }

  async creatorInfo(account: Pick<PublishAccount, "accessToken">): Promise<CreatorInfo> {
    const d = await this.call<Json>(account.accessToken, "POST", "/post/publish/creator_info/query/", {});
    const options = Array.isArray(d.privacy_level_options) ? d.privacy_level_options : [];
    return {
      handle: String(d.creator_username ?? ""),
      privacyOptions: options.flatMap((o) => TiktokPrivacySchema.safeParse(o).data ?? []),
      commentsOff: d.comment_disabled === true,
      duetOff: d.duet_disabled === true,
      stitchOff: d.stitch_disabled === true,
      maxSeconds: typeof d.max_video_post_duration_sec === "number" ? d.max_video_post_duration_sec : null,
    };
  }

  async publish(req: PublishRequest): Promise<PublishResult> {
    const token = req.account.accessToken;
    if (req.resumeToken) {
      // An earlier attempt sent the whole video. A failed one can be started over; any other may still go out.
      const before = await this.status(token, req.resumeToken);
      if (before.status !== "FAILED") return this.finish(token, req.resumeToken);
    }
    const publishId = await this.upload(req);
    return this.finish(token, publishId);
  }

  private async upload(req: PublishRequest): Promise<string> {
    const token = req.account.accessToken;
    const { privacy, ...o } = req.options;
    const may = await this.creatorInfo(req.account);
    if (!privacy || !may.privacyOptions.includes(privacy)) throw refusal("privacy_level_option_mismatch", "", 400);

    const video = await downloadVideo(this.f, req.videoUrl);
    const total = video.byteLength;
    const chunk = Math.min(CHUNK_BYTES, total);
    const count = Math.max(1, Math.floor(total / chunk));
    const started = await this.call<{ publish_id?: string; upload_url?: string }>(token, "POST", "/post/publish/video/init/", {
      post_info: {
        privacy_level: privacy,
        title: req.caption.slice(0, MAX_CAPTION),
        disable_comment: may.commentsOff || !o.allow_comments,
        disable_duet: may.duetOff || !o.allow_duet,
        disable_stitch: may.stitchOff || !o.allow_stitch,
        brand_content_toggle: o.paid_partnership === true,
        brand_organic_toggle: o.own_brand === true,
        is_aigc: true,
      },
      source_info: { source: "FILE_UPLOAD", video_size: total, chunk_size: chunk, total_chunk_count: count },
    });
    const { publish_id: publishId, upload_url: uploadUrl } = started;
    if (!publishId || !uploadUrl) throw new PublishError("TikTok did not say where to send the video.", { retryable: true });

    for (let i = 0; i < count; i++) {
      const last = i === count - 1;
      const from = i * chunk;
      const to = last ? total : from + chunk;
      // An upload that stops half-way is never posted. Once the last piece is sent it may be, so remember it first.
      if (last) await req.saveProgress?.(publishId);
      const res = await reach(
        "TikTok",
        () => this.f(uploadUrl, { method: "PUT", headers: { "content-type": "video/mp4", "content-range": `bytes ${from}-${to - 1}/${total}` }, body: video.subarray(from, to), signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS) }),
        last ? publishId : undefined,
      );
      if (!res.ok) throw new PublishError(`TikTok did not take the video (${res.status}).`, { retryable: true, resumeToken: last ? publishId : undefined });
    }
    return publishId;
  }

  private status = (token: string, publishId: string): Promise<Status> => this.call<Status>(token, "POST", "/post/publish/status/fetch/", { publish_id: publishId }, publishId);

  private async finish(token: string, publishId: string): Promise<PublishResult> {
    for (let i = 0; i < (this.opts.maxPolls ?? 60); i++) {
      const s = await this.status(token, publishId);
      // Only a public post gets an id of its own; until then its publish id stands in for it.
      if (s.status === "PUBLISH_COMPLETE") return { externalId: String(s.publicaly_available_post_id?.[0] ?? publishId) };
      if (s.status === "FAILED") throw refusal(s.fail_reason ?? "", `TikTok could not post the video${s.fail_reason ? ` (${s.fail_reason.replaceAll("_", " ")})` : ""}.`, 200, publishId);
      await this.sleep(this.opts.pollIntervalMs ?? 5000);
    }
    throw new PublishError("TikTok is still processing the video.", { retryable: true, resumeToken: publishId });
  }

  async fetchPostMetrics(account: PublishAccount, externalId: string): Promise<PostMetrics> {
    const id = /^\d+$/.test(externalId) ? externalId : (await this.status(account.accessToken, externalId)).publicaly_available_post_id?.[0];
    if (id === undefined) throw new PublishError("TikTok gives no numbers for a video that is not public.");
    const d = await this.call<{ videos?: Record<string, number>[] }>(account.accessToken, "POST", "/video/query/?fields=id,view_count,like_count,comment_count,share_count", { filters: { video_ids: [String(id)] } });
    const v = d.videos?.[0];
    if (!v) throw new PublishError("TikTok does not know that video any more.");
    // TikTok does not share how often a video was saved.
    return { views: v.view_count ?? 0, likes: v.like_count ?? 0, comments: v.comment_count ?? 0, shares: v.share_count ?? 0, saves: 0 };
  }

  async fetchAccountStats(account: PublishAccount): Promise<AccountStats> {
    const { followers } = await this.verifyAccount(account.accessToken);
    return { followers };
  }

  async verifyAccount(accessToken: string): Promise<AccountIdentity> {
    const { user } = await this.call<{ user?: Json }>(accessToken, "GET", "/user/info/?fields=open_id,username,display_name,follower_count");
    if (!user?.open_id) throw new PublishError("TikTok did not say whose account that is.");
    return { externalId: String(user.open_id), handle: String(user.username ?? user.display_name ?? "TikTok account"), followers: Number(user.follower_count ?? 0) };
  }
}

function refusal(code: string, message: string, status: number, resumeToken?: string): PublishError {
  if (RECONNECT_CODES.has(code) || status === 401) return new PublishError("TikTok says the sign-in has expired. Connect the account again.", { needsReconnect: true, resumeToken });
  if (PLAIN[code]) return new PublishError(PLAIN[code], { resumeToken });
  return new PublishError(message.startsWith("TikTok") ? message : `TikTok: ${message}`, { retryable: status >= 500 || status === 429 || RETRY_CODES.has(code), resumeToken });
}
