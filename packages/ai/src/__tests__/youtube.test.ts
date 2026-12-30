import { describe, expect, it } from "vitest";
import { LookupError } from "../clients/public-api";
import { findShorts } from "../clients/youtube";

const KEY = "yt-test-key";
const TODAY = "2026-12-24";

type Video = { id: string; views: number; channel?: string; duration?: string; title?: string };
const LONG_COMMENT = "mine fit all winter and now it will not even open";

/** YouTube with these videos behind every search. */
function youtube(videos: Video[], comments: Record<string, string[] | number> = {}, status = 200) {
  const requests: { url: URL; init: RequestInit }[] = [];
  const fetchImpl = (async (input: string | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    requests.push({ url, init });
    if (status !== 200) return Response.json({ error: { message: `bad key ${KEY}` } }, { status });
    const what = url.pathname.split("/").at(-1);
    if (what === "search") return Response.json({ items: videos.map((v) => ({ id: { videoId: v.id } })) });
    if (what === "videos") {
      const asked = url.searchParams.get("id")!.split(",");
      return Response.json({
        items: videos.filter((v) => asked.includes(v.id)).map((v) => ({
          id: v.id,
          snippet: { title: v.title ?? `Title ${v.id}`, channelId: v.channel ?? `ch-${v.id}`, channelTitle: "A channel", publishedAt: "2026-10-01T10:00:00Z", description: "" },
          contentDetails: { duration: v.duration ?? "PT45S" },
          statistics: { viewCount: String(v.views) },
        })),
      });
    }
    const id = url.searchParams.get("videoId")!;
    const said = comments[id] ?? [];
    if (typeof said === "number") return Response.json({ error: { errors: [{ reason: said === 403 ? "commentsDisabled" : "backendError" }] } }, { status: said });
    return Response.json({
      items: said.map((text, i) => ({
        snippet: { topLevelComment: { id: `${id}-c${i}`, snippet: { textDisplay: text, authorDisplayName: "Jo Private", publishedAt: "2026-11-02T08:00:00Z" } } },
      })),
    });
  }) as typeof fetch;
  return { fetchImpl, requests, options: { apiKey: KEY, today: TODAY, fetchImpl } };
}

describe("findShorts", () => {
  it("gives the most watched short videos first, with YouTube's own numbers and links that open", async () => {
    const yt = youtube([{ id: "small", views: 12_000 }, { id: "big", views: 950_000 }], { big: [LONG_COMMENT] });
    const shorts = await findShorts(["drawer sticks in summer"], yt.options);
    expect(shorts.map((s) => [s.url, s.views])).toEqual([
      ["https://www.youtube.com/watch?v=big", 950_000],
      ["https://www.youtube.com/watch?v=small", 12_000],
    ]);
    expect(shorts[0]!.comments).toEqual([{ text: LONG_COMMENT, url: "https://www.youtube.com/watch?v=big&lc=big-c0", date: "2026-11-02" }]);
  });

  it("only looks for short videos of the last year", async () => {
    const yt = youtube([{ id: "a", views: 1 }]);
    await findShorts(["one", "two"], yt.options);
    const searches = yt.requests.filter((r) => r.url.pathname.endsWith("/search")).map((r) => Object.fromEntries(r.url.searchParams));
    expect(searches.map((s) => s.q)).toEqual(["one", "two"]);
    expect(searches[0]).toMatchObject({ type: "video", videoDuration: "short", publishedAfter: "2025-12-24T00:00:00Z" });
  });

  it("leaves out anything longer than a Short, and lets no channel fill the list", async () => {
    const yt = youtube([
      { id: "long", views: 9_000_000, duration: "PT3M1S" },
      { id: "live", views: 8_000_000, duration: "P0D" },
      { id: "three", views: 50_000, duration: "PT3M" },
      ...["a", "b", "c"].map((id, i) => ({ id, views: 100_000 - i, channel: "same" })),
    ]);
    expect((await findShorts(["x"], yt.options)).map((s) => s.url.split("=")[1])).toEqual(["a", "b", "three"]);
  });

  it("leaves out videos hardly anybody watched", async () => {
    const yt = youtube([{ id: "few", views: 9_999 }, { id: "many", views: 10_000 }]);
    expect((await findShorts(["x"], yt.options)).map((s) => s.views)).toEqual([10_000]);
  });

  it("looks at every result, 50 at a time", async () => {
    const yt = youtube(Array.from({ length: 120 }, (_, i) => ({ id: `v${i}`, views: 10_000 + i })));
    expect((await findShorts(["x"], yt.options))[0]!.views).toBe(10_119);
    expect(yt.requests.filter((r) => r.url.pathname.endsWith("/videos")).map((r) => r.url.searchParams.get("id")!.split(",").length)).toEqual([50, 50, 20]);
  });

  it("asks for each video once, however many searches found it", async () => {
    const yt = youtube([{ id: "a", views: 50_000 }]);
    expect(await findShorts(["one", "two", "three"], yt.options)).toHaveLength(1);
    expect(yt.requests.filter((r) => r.url.pathname.endsWith("/videos")).map((r) => r.url.searchParams.get("id"))).toEqual(["a"]);
  });

  it("never spends more than three of the day's searches, and skips empty ones", async () => {
    const yt = youtube([{ id: "a", views: 50_000 }]);
    await findShorts(["", "  ", "1", "2", "3", "4", "5"], yt.options);
    expect(yt.requests.filter((r) => r.url.pathname.endsWith("/search"))).toHaveLength(3);
  });

  it("keeps a video whose comments are off, and leaves out comments too short to check and who wrote them", async () => {
    const yt = youtube([{ id: "off", views: 90_000 }, { id: "on", views: 50_000 }], { off: 403, on: ["lol", LONG_COMMENT] });
    const shorts = await findShorts(["x"], yt.options);
    expect(shorts.map((s) => s.comments.length)).toEqual([0, 1]);
    expect(JSON.stringify(shorts)).not.toContain("Jo Private");
  });

  it("does not take broken comments for a video without any", async () => {
    const yt = youtube([{ id: "a", views: 90_000 }], { a: 500 });
    await expect(findShorts(["x"], yt.options)).rejects.toThrow(LookupError);
  });

  it("returns nothing when nothing was found", async () => {
    const yt = youtube([]);
    expect(await findShorts(["x"], yt.options)).toEqual([]);
    expect(yt.requests).toHaveLength(1);
  });

  it("sends the key in a header, and never shows it", async () => {
    const yt = youtube([], {}, 400);
    const error = await findShorts(["x"], yt.options).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LookupError);
    expect(String(error)).not.toContain(KEY);
    expect(yt.requests[0]!.url.href).not.toContain(KEY);
    expect(new Headers(yt.requests[0]!.init.headers).get("x-goog-api-key")).toBe(KEY);
  });

  it("calls a failed connection a YouTube problem", async () => {
    const fetchImpl = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    await expect(findShorts(["x"], { apiKey: KEY, today: TODAY, fetchImpl })).rejects.toThrow(LookupError);
  });
});
