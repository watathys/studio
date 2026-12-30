import { PublishError, type AccountIdentity, type AccountStats, type PostMetrics, type PublishAccount, type PublishAdapter, type PublishRequest, type PublishResult } from "./adapter";
import { downloadVideo, reach, readJson, REQUEST_TIMEOUT_MS, UPLOAD_TIMEOUT_MS, type HttpOptions, type Json } from "./http";

const API = "https://www.googleapis.com/youtube/v3";
const UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status";
const MAX_TITLE = 100;
/** The limit is 5000 bytes; an accented letter or emoji takes more than one. */
const MAX_DESCRIPTION_BYTES = 5000;

const PLAIN: Readonly<Record<string, string>> = {
  quotaExceeded: "YouTube's limit for uploads through us is used up for today. Pick another day.",
  uploadLimitExceeded: "This channel has uploaded as many videos as YouTube allows today. Pick another day.",
  youtubeSignupRequired: "That Google account has no YouTube channel yet. Make one, then connect it again.",
};

/** YouTube refuses these two characters in a title or a description. */
const clean = (text: string) => text.replace(/[<>]/g, "").trim();
function cutToBytes(text: string, max: number): string {
  let out = "";
  let size = 0;
  for (const letter of text) {
    size += Buffer.byteLength(letter);
    if (size > max) break;
    out += letter;
  }
  return out;
}

/** Uploads through the YouTube Data API. A vertical video of up to three minutes becomes a Short on its own. */
export class YouTubeAdapter implements PublishAdapter {
  readonly name = "youtube";
  private readonly f: typeof fetch;

  constructor(opts: HttpOptions = {}) {
    this.f = opts.fetch ?? fetch;
  }

  async publish(req: PublishRequest): Promise<PublishResult> {
    const video = await downloadVideo(this.f, req.videoUrl);
    let session = req.resumeToken;
    let from = 0;
    if (session) {
      // An earlier attempt. YouTube says how much of it arrived, or that it is done.
      const state = await this.progress(session, video.byteLength);
      if (state.type === "done") return { externalId: state.id };
      if (state.type === "gone") session = undefined;
      else from = state.next;
    }
    if (!session) {
      session = await this.start(req, video.byteLength);
      // Once the video is sent it is posted, so remember this upload before sending it.
      await req.saveProgress?.(session);
    }
    const url = session;
    const headers: Record<string, string> = { "content-type": "video/mp4" };
    if (from > 0) headers["content-range"] = `bytes ${from}-${video.byteLength - 1}/${video.byteLength}`;
    const res = await reach("YouTube", () => this.f(url, { method: "PUT", headers, body: video.subarray(from), signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS) }), url);
    const json = await readJson(res);
    if (!res.ok) throw refusal(json, res.status, url);
    if (typeof json.id !== "string") throw new PublishError("YouTube took the video without saying which one it is. Check the channel before you post it again.");
    return { externalId: json.id, permalink: `https://www.youtube.com/shorts/${json.id}` };
  }

  private async start(req: PublishRequest, size: number): Promise<string> {
    const body = {
      snippet: { title: clean(req.title).slice(0, MAX_TITLE) || "New video", description: cutToBytes(clean(req.caption), MAX_DESCRIPTION_BYTES) },
      status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
    };
    const res = await reach("YouTube", () =>
      this.f(UPLOAD, {
        method: "POST",
        headers: { authorization: `Bearer ${req.account.accessToken}`, "content-type": "application/json; charset=UTF-8", "x-upload-content-length": String(size), "x-upload-content-type": "video/mp4" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }),
    );
    if (!res.ok) throw refusal(await readJson(res), res.status);
    const location = res.headers.get("location");
    if (!location) throw new PublishError("YouTube did not say where to send the video.", { retryable: true });
    return location;
  }

  private async progress(session: string, size: number): Promise<{ type: "done"; id: string } | { type: "gone" } | { type: "partial"; next: number }> {
    const res = await reach("YouTube", () => this.f(session, { method: "PUT", headers: { "content-range": `bytes */${size}` }, redirect: "manual", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }), session);
    if (res.status === 308) {
      const last = /-(\d+)$/.exec(res.headers.get("range") ?? "")?.[1];
      return { type: "partial", next: last === undefined ? 0 : Number(last) + 1 };
    }
    if (res.status === 404 || res.status === 410) return { type: "gone" };
    const json = await readJson(res);
    if (res.ok && typeof json.id === "string") return { type: "done", id: json.id };
    if (res.ok) throw new PublishError("YouTube has the video, but did not say which one it is. Check the channel before you post it again.", { resumeToken: session });
    throw refusal(json, res.status, session);
  }

  private async list(accessToken: string, path: string): Promise<Json[]> {
    const res = await reach("YouTube", () => this.f(`${API}${path}`, { headers: { authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }));
    const json = await readJson(res);
    if (!res.ok) throw refusal(json, res.status);
    return Array.isArray(json.items) ? (json.items as Json[]) : [];
  }

  async fetchPostMetrics(account: PublishAccount, externalId: string): Promise<PostMetrics> {
    const [video] = await this.list(account.accessToken, `/videos?part=statistics&id=${encodeURIComponent(externalId)}`);
    if (!video) throw new PublishError("YouTube does not know that video any more.");
    const s = (video.statistics ?? {}) as Record<string, string | undefined>;
    // YouTube does not share how often a video was shared or saved.
    return { views: Number(s.viewCount ?? 0), likes: Number(s.likeCount ?? 0), comments: Number(s.commentCount ?? 0), shares: 0, saves: 0 };
  }

  async fetchAccountStats(account: PublishAccount): Promise<AccountStats> {
    const { followers } = await this.verifyAccount(account.accessToken);
    return { followers };
  }

  async verifyAccount(accessToken: string): Promise<AccountIdentity> {
    const [channel] = await this.list(accessToken, "/channels?part=snippet,statistics&mine=true");
    if (typeof channel?.id !== "string") throw new PublishError(PLAIN.youtubeSignupRequired!);
    const snippet = (channel.snippet ?? {}) as Record<string, string | undefined>;
    const stats = (channel.statistics ?? {}) as Record<string, string | undefined>;
    return { externalId: channel.id, handle: snippet.customUrl?.replace(/^@/, "") ?? snippet.title ?? "YouTube channel", followers: Number(stats.subscriberCount ?? 0) };
  }
}

function refusal(json: Json, status: number, resumeToken?: string): PublishError {
  const error = (json.error ?? {}) as { message?: string; errors?: { reason?: string }[] };
  const reason = error.errors?.[0]?.reason ?? "";
  if (status === 401) return new PublishError("YouTube says the sign-in has expired. Connect the account again.", { needsReconnect: true, resumeToken });
  if (PLAIN[reason]) return new PublishError(PLAIN[reason], { resumeToken });
  return new PublishError(`YouTube: ${error.message ?? `it answered ${status}`}`, { retryable: status >= 500 || status === 429 || reason === "rateLimitExceeded", resumeToken });
}
