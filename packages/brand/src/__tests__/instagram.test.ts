import { PostOptionsSchema } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { publishAdapters, DryRunAdapter, InstagramGraphAdapter, isDryRunId, PublishError, type PublishRequest } from "../publish";

type Call = { method: string; path: string; query: Record<string, string>; form: Record<string, string>; auth: string | null };

/** A pretend Instagram: routes by method and path, records every request. */
function fakeInstagram(routes: (c: Call, n: number) => { status?: number; body?: unknown } | Error | undefined) {
  const calls: Call[] = [];
  const f = (async (input: string, init: RequestInit) => {
    const u = new URL(input);
    const call: Call = {
      method: init.method ?? "GET",
      path: u.pathname.replace(/^\/v26\.0\//, ""),
      query: Object.fromEntries(u.searchParams),
      form: init.body ? Object.fromEntries(new URLSearchParams(String(init.body))) : {},
      auth: new Headers(init.headers).get("authorization"),
    };
    calls.push(call);
    const r = routes(call, calls.length);
    if (r instanceof Error) throw r;
    return new Response(JSON.stringify(r?.body ?? {}), { status: r?.status ?? 200 });
  }) as unknown as typeof fetch;
  return { f, calls };
}

const account = { id: "acc", platform: "instagram" as const, externalId: "1789", handle: "kazzi", accessToken: "IGAA_tok" };
const req = (over: Partial<PublishRequest> = {}): PublishRequest => ({
  account,
  videoUrl: "https://files.example/final.mp4?sig=1",
  title: "Which syrup first?",
  caption: "Which syrup first? #dirtysoda",
  trial: true,
  options: PostOptionsSchema.parse({}),
  idempotencyKey: "item-1",
  ...over,
});
const adapter = (f: typeof fetch, over = {}) =>
  new InstagramGraphAdapter({ version: "v26.0", fetch: f, sleep: async () => undefined, maxPolls: 4, ...over });

describe("InstagramGraphAdapter.publish", () => {
  it("creates a trial reel container, waits for it, publishes, and returns the id and link", async () => {
    let polls = 0;
    const { f, calls } = fakeInstagram((c) => {
      if (c.method === "POST" && c.path === "1789/media") return { body: { id: "C1" } };
      if (c.path === "C1") return { body: { status_code: ++polls < 3 ? "IN_PROGRESS" : "FINISHED" } };
      if (c.path === "1789/media_publish") return { body: { id: "M1" } };
      if (c.path === "M1") return { body: { permalink: "https://instagram.com/reel/abc" } };
      return { status: 404 };
    });
    const out = await adapter(f).publish(req());
    expect(out).toEqual({ externalId: "M1", permalink: "https://instagram.com/reel/abc" });
    const create = calls[0]!;
    expect(create.form).toEqual({
      media_type: "REELS",
      video_url: "https://files.example/final.mp4?sig=1",
      caption: "Which syrup first? #dirtysoda",
      trial_params: '{"graduation_strategy":"MANUAL"}',
    });
    expect(create.auth).toBe("Bearer IGAA_tok");
    expect(calls.find((c) => c.path === "1789/media_publish")!.form).toEqual({ creation_id: "C1" });
  });

  it("posts a normal reel (no trial parameters) when trial is off", async () => {
    const { f, calls } = fakeInstagram((c) =>
      c.path === "1789/media" ? { body: { id: "C1" } } : c.path === "C1" ? { body: { status_code: "FINISHED" } } : c.path === "1789/media_publish" ? { body: { id: "M1" } } : {},
    );
    await adapter(f).publish(req({ trial: false }));
    expect(calls[0]!.form).not.toHaveProperty("trial_params");
  });

  it("keeps the container to resume when the video is still processing", async () => {
    const { f } = fakeInstagram((c) => (c.path === "1789/media" ? { body: { id: "C1" } } : { body: { status_code: "IN_PROGRESS" } }));
    const err = await adapter(f).publish(req()).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PublishError);
    expect(err).toMatchObject({ retryable: true, resumeToken: "C1", ambiguous: false });
  });

  it("resumes from a container instead of uploading the video again", async () => {
    const { f, calls } = fakeInstagram((c) =>
      c.path === "C1" ? { body: { status_code: "FINISHED" } } : c.path === "1789/media_publish" ? { body: { id: "M1" } } : {},
    );
    const out = await adapter(f).publish(req({ resumeToken: "C1" }));
    expect(out.externalId).toBe("M1");
    expect(calls.some((c) => c.path === "1789/media")).toBe(false);
  });

  it.each(["EXPIRED", "ERROR"])("starts again when the container is %s", async (status_code) => {
    let created = 0;
    const { f } = fakeInstagram((c) => {
      if (c.path === "OLD") return { body: { status_code } };
      if (c.path === "1789/media") return { body: { id: `NEW${++created}` } };
      if (c.path === "NEW1") return { body: { status_code: "FINISHED" } };
      if (c.path === "1789/media_publish") return { body: { id: "M1" } };
      return {};
    });
    expect((await adapter(f).publish(req({ resumeToken: "OLD" }))).externalId).toBe("M1");
    expect(created).toBe(1);
  });

  it("never posts twice: a container already published is looked up by its caption", async () => {
    const recent = new Date("2026-12-07T18:00:30Z").toISOString();
    const { f, calls } = fakeInstagram((c) => {
      if (c.path === "C1") return { body: { status_code: "PUBLISHED" } };
      if (c.path === "1789/media") return { body: { data: [{ id: "OTHER", caption: "x", timestamp: recent }, { id: "M1", caption: "Which syrup first? #dirtysoda", timestamp: recent, permalink: "https://instagram.com/reel/abc" }] } };
      return {};
    });
    const out = await adapter(f, { now: () => new Date("2026-12-07T18:05:00Z") }).publish(req({ resumeToken: "C1" }));
    expect(out).toEqual({ externalId: "M1", permalink: "https://instagram.com/reel/abc" });
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it.each([
    ["finds a post without a caption when only one can be it", 1, "M1"],
    ["asks for a person when two posts without a caption could be it", 2, null],
  ])("%s", async (_what, count, found) => {
    const timestamp = new Date("2026-12-07T18:00:30Z").toISOString();
    const { f, calls } = fakeInstagram((c) =>
      c.path === "C1" ? { body: { status_code: "PUBLISHED" } } : { body: { data: [{ id: "OTHER", caption: "x", timestamp }, ...Array.from({ length: count }, (_, i) => ({ id: `M${i + 1}`, timestamp }))] } },
    );
    const posted = adapter(f, { now: () => new Date("2026-12-07T18:05:00Z") }).publish(req({ caption: "", resumeToken: "C1" }));
    if (found) expect((await posted).externalId).toBe(found);
    else await expect(posted).rejects.toThrow(/Check the account/);
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("asks for a person rather than guess when it cannot find a published post", async () => {
    const { f, calls } = fakeInstagram((c) => (c.path === "C1" ? { body: { status_code: "PUBLISHED" } } : { body: { data: [] } }));
    const err = await adapter(f).publish(req({ resumeToken: "C1" })).catch((e: unknown) => e);
    expect(err).toMatchObject({ retryable: false });
    expect(String((err as Error).message)).toMatch(/Check the account/);
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("flags a publish that may have gone through when the connection dropped", async () => {
    const { f } = fakeInstagram((c) => {
      if (c.path === "1789/media") return { body: { id: "C1" } };
      if (c.path === "C1") return { body: { status_code: "FINISHED" } };
      if (c.path === "1789/media_publish") return new Error("socket hang up");
      return {};
    });
    expect(await adapter(f).publish(req()).catch((e: unknown) => e)).toMatchObject({ retryable: true, ambiguous: true, resumeToken: "C1" });
  });

  it("says when the sign-in has expired, and does not retry", async () => {
    const { f } = fakeInstagram(() => ({ status: 400, body: { error: { message: "Error validating access token", code: 190 } } }));
    expect(await adapter(f).publish(req()).catch((e: unknown) => e)).toMatchObject({ needsReconnect: true, retryable: false });
  });

  it("retries rate limits and server errors, but not a refused video", async () => {
    const limited = fakeInstagram(() => ({ status: 400, body: { error: { message: "Application request limit reached", code: 4 } } }));
    expect(await adapter(limited.f).publish(req()).catch((e: unknown) => e)).toMatchObject({ retryable: true });
    const down = fakeInstagram(() => ({ status: 503 }));
    expect(await adapter(down.f).publish(req()).catch((e: unknown) => e)).toMatchObject({ retryable: true });
    const refused = fakeInstagram(() => ({ status: 400, body: { error: { message: "Media upload has failed", code: 2207026 } } }));
    expect(await adapter(refused.f).publish(req()).catch((e: unknown) => e)).toMatchObject({ retryable: false });
  });

  it("reports a video Instagram could not process", async () => {
    const { f } = fakeInstagram((c) => {
      if (c.path === "1789/media") return { body: { id: "C1" } };
      if (c.path === "C1") return { body: c.query.fields === "status" ? { status: "Error: video too long" } : { status_code: "ERROR" } };
      return {};
    });
    const err = await adapter(f).publish(req()).catch((e: unknown) => e);
    expect(err).toMatchObject({ retryable: false });
    expect(String((err as Error).message)).toMatch(/video too long/);
  });
});

describe("InstagramGraphAdapter metrics and accounts", () => {
  it("reads each metric, in either of Instagram's shapes, and keeps going when one is missing", async () => {
    const { f } = fakeInstagram((c) => {
      const m = c.query.metric;
      if (m === "views") return { body: { data: [{ name: "views", values: [{ value: 1200 }] }] } };
      if (m === "likes") return { body: { data: [{ name: "likes", total_value: { value: 80 } }] } };
      if (m === "saved") return { body: { data: [{ name: "saved", values: [{ value: 14 }] }] } };
      return { status: 400, body: { error: { message: "metric not supported", code: 100 } } };
    });
    expect(await adapter(f).fetchPostMetrics(account, "M1")).toEqual({ views: 1200, likes: 80, comments: 0, shares: 0, saves: 14 });
  });

  it("fails when Instagram gives no numbers at all", async () => {
    const { f } = fakeInstagram(() => ({ status: 400, body: { error: { message: "nope", code: 100 } } }));
    await expect(adapter(f).fetchPostMetrics(account, "M1")).rejects.toBeInstanceOf(PublishError);
  });

  it("reads followers and checks a token", async () => {
    const { f, calls } = fakeInstagram((c) =>
      c.path === "me" ? { body: { user_id: "1789", username: "kazzi", followers_count: 250 } } : { body: { followers_count: 262 } },
    );
    expect(await adapter(f).verifyAccount("tok")).toEqual({ externalId: "1789", handle: "kazzi", followers: 250 });
    expect(calls[0]!.auth).toBe("Bearer tok");
    expect(await adapter(f).fetchAccountStats(account)).toEqual({ followers: 262 });
  });

  it("rejects a token with no Instagram account behind it", async () => {
    const { f } = fakeInstagram(() => ({ body: {} }));
    await expect(adapter(f).verifyAccount("tok")).rejects.toThrow(/professional account/);
  });
});

describe("dry run and selection", () => {
  it("makes a stable fake id and posts nothing", async () => {
    const a = new DryRunAdapter();
    const one = await a.publish(req());
    expect(isDryRunId(one.externalId)).toBe(true);
    expect(await a.publish(req())).toEqual(one);
    expect((await a.publish(req({ idempotencyKey: "other" }))).externalId).not.toBe(one.externalId);
    expect(isDryRunId("17900000000")).toBe(false);
  });

  it("is the dry run unless posting for real is asked for by name", () => {
    for (const p of ["instagram", "tiktok", "youtube"] as const) expect(publishAdapters({ PUBLISH_ADAPTER: "dry-run", INSTAGRAM_API_VERSION: "v26.0" })(p).name).toBe("dry-run");
    for (const p of ["instagram", "tiktok", "youtube"] as const) expect(publishAdapters({ PUBLISH_ADAPTER: "live", INSTAGRAM_API_VERSION: "v26.0" })(p).name).toBe(p);
  });
});
