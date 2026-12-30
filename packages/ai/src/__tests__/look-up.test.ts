import { describe, expect, it } from "vitest";
import { findReels } from "../clients/instagram-discovery";
import { LookupError } from "../clients/public-api";
import { findPosts } from "../clients/x-search";
import { lookUpOn, platformsFrom } from "../fact-check/look-up";

const TOKEN = "secret-token-1";

function answering(answer: (url: URL) => Response) {
  const requests: { url: URL; headers: Headers }[] = [];
  const fetchImpl = (async (input: string | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    requests.push({ url, headers: new Headers(init.headers) });
    return answer(url);
  }) as typeof fetch;
  return { fetchImpl, requests };
}

describe("findReels", () => {
  const reel = (code: string, views: number, over = {}) => ({
    caption: `#wood\nWhy is it stuck again? #fyp\nMore text`, media_product_type: "REELS", timestamp: "2026-11-01T10:00:00+0000", permalink: `https://www.instagram.com/reel/${code}/`, view_count: views, ...over,
  });
  const accounts: Record<string, unknown[]> = { shopa: [reel("AAAAA", 50_000), reel("BBBBB", 900_000), reel("CCCCC", 70_000), reel("PPPPP", 990_000, { media_product_type: "FEED" })], shopb: [reel("DDDDD", 200)] };
  const nameIn = (url: URL) => /username\(([^)]*)\)/.exec(url.searchParams.get("fields")!)![1]!;
  const instagram = (failure = { status: 400, code: 110 }) =>
    answering((url) => {
      const data = accounts[nameIn(url)];
      return data ? Response.json({ business_discovery: { media: { data } } }) : Response.json({ error: { code: failure.code, message: `no ${TOKEN}` } }, { status: failure.status });
    });
  const options = (fetchImpl: typeof fetch) => ({ userId: "178414", token: TOKEN, version: "v26.0", fetchImpl });

  it("gives an account's most watched reels, titled with the first line people read", async () => {
    const reels = await findReels(["@ShopA", "shopb"], options(instagram().fetchImpl));
    expect(reels.map((r) => [r.url.split("/").at(-2), r.views])).toEqual([["BBBBB", 900_000], ["CCCCC", 70_000]]);
    expect(reels[0]).toMatchObject({ title: "Why is it stuck again?", channel: "@shopa", date: "2026-11-01", lengthS: null, comments: [] });
  });

  it("passes over an account that does not exist", async () => {
    expect(await findReels(["madeup", "shopa"], options(instagram().fetchImpl))).toHaveLength(2);
  });

  it("says so, without the token, when no account can be read: our own sign-in may have run out", async () => {
    const error = await findReels(["madeup"], options(instagram({ status: 400, code: 190 }).fetchImpl)).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LookupError);
    expect(String(error)).toMatch(/code 190/);
    expect(String(error)).not.toContain(TOKEN);
  });

  it("never lets a name change the question, and asks for five accounts at most", async () => {
    const ig = instagram();
    await findReels(["x){id},me(", "a b", "", "shopa", "b", "c", "d", "e", "f"], options(ig.fetchImpl));
    expect(ig.requests.map((r) => nameIn(r.url))).toEqual(["shopa", "b", "c", "d", "e"]);
    expect(ig.requests[0]!.url.href).not.toContain(TOKEN);
    expect(ig.requests[0]!.headers.get("authorization")).toBe(`Bearer ${TOKEN}`);
  });
});

describe("findPosts", () => {
  const post = (id: string, text: string) => ({ id, text, created_at: "2026-12-22T09:00:00.000Z" });

  it("gives what people said, with a link and without anyone's name", async () => {
    const x = answering(() => Response.json({ data: [post("1", "@jo @sam my drawer is stuck again and I blame the weather"), post("2", "ugh"), post("3", "asking @someone why my drawer keeps getting stuck")] }));
    expect(await findPosts(["drawer stuck"], { token: TOKEN, fetchImpl: x.fetchImpl })).toEqual([
      { text: "my drawer is stuck again and I blame the weather", url: "https://x.com/i/web/status/1", date: "2026-12-22" },
    ]);
  });

  it("pays for thirty posts at most, and searches for plain words only", async () => {
    const x = answering(() => Response.json({ meta: { result_count: 0 } }));
    expect(await findPosts(["from:jo OR drawer keeps getting stuck", "two", "three", "four"], { token: TOKEN, fetchImpl: x.fetchImpl })).toEqual([]);
    expect(x.requests).toHaveLength(3);
    expect(x.requests.map((r) => r.url.searchParams.get("max_results"))).toEqual(["10", "10", "10"]);
    expect(x.requests[0]!.url.searchParams.get("query")).toMatch(/^from jo or drawer lang:en -is:retweet/);
    expect(x.requests[0]!.url.href).not.toContain(TOKEN);
  });
});

describe("lookUpOn", () => {
  const wanted = { searches: ["why is my drawer stuck"], post_searches: ["drawer stuck"], accounts: ["shopa"] };

  it("is not there without a key, and needs both halves for Instagram", () => {
    const none = { INSTAGRAM_API_VERSION: "v26.0" };
    expect(lookUpOn(platformsFrom(none))).toBeUndefined();
    expect(lookUpOn(platformsFrom({ ...none, INSTAGRAM_LOOKUP_TOKEN: TOKEN }))).toBeUndefined();
    expect(platformsFrom({ ...none, INSTAGRAM_LOOKUP_TOKEN: TOKEN, INSTAGRAM_LOOKUP_USER_ID: "1" }).instagram).toMatchObject({ userId: "1", version: "v26.0" });
  });

  it("keeps what one platform found when another fails", async () => {
    const x = answering(() => Response.json({ data: [{ id: "1", text: "my drawer is stuck again and I blame the weather", created_at: "2026-12-22T09:00:00Z" }] }));
    const down = answering(() => new Response("no", { status: 503 }));
    const found = await lookUpOn({ x: { token: TOKEN, fetchImpl: x.fetchImpl }, youtube: { apiKey: "k", fetchImpl: down.fetchImpl } })!(wanted, "2026-12-24");
    expect(found.posts).toHaveLength(1);
    expect(found.problems).toEqual(["YouTube was left out. YouTube answered 503 for search."]);
  });

  it("says so when an answer has another shape than agreed", async () => {
    const broken = (async () => Response.json({ data: [{ id: "1", text: null }] })) as typeof fetch;
    const found = await lookUpOn({ x: { token: TOKEN, fetchImpl: broken } })!(wanted, "2026-12-24");
    expect(found.problems[0]).toMatch(/not what it should be/);
  });
});
