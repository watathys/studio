import { describe, expect, it } from "vitest";
import { excerpt, openSources, sourceKey } from "../fact-check/open-sources";
import { onlyFromApi, shortsText, videoKey } from "../fact-check/shorts";
import type { Short } from "../clients/public-api";
import { resultsText } from "../fact-check/results";

describe("openSources", () => {
  const none = (async () => Response.json({ resultList: { result: [] } })) as typeof fetch;

  it("reads an ordinary page once, however often it is linked", async () => {
    const read: string[] = [];
    const sources = await openSources(["https://a.example/wood", "https://a.example/wood/", "https://a.example/wood#top"], {
      fetchImpl: none,
      readPage: async (url) => (read.push(url), { url, title: "Wood", text: "Oak moves with the seasons." }),
    });
    expect(read).toHaveLength(1);
    expect(sources.get(sourceKey("https://a.example/wood"))).toMatchObject({ id: "S1", kind: "page", text: "Oak moves with the seasons.", error: null });
  });

  it("remembers where a link really led, and spots a retraction in a page's title", async () => {
    const sources = await openSources(["https://uni.example/out?to=shop"], {
      fetchImpl: none,
      readPage: async () => ({ url: "https://shop.example/blog", title: "RETRACTED: Oak and damp", text: "Oak." }),
    });
    expect([...sources.values()][0]).toMatchObject({ address: "https://shop.example/blog", retracted: true });
  });

  it("keeps a source that will not open, with the reason, and never lets it pass as read", async () => {
    const sources = await openSources(["https://a.example/x", "https://pubmed.ncbi.nlm.nih.gov/99999999/", "not a link"], {
      fetchImpl: none,
      readPage: async () => {
        throw new Error("That page answered with an error (403).");
      },
    });
    expect([...sources.values()].map((s) => [s.text, s.error])).toEqual([
      ["", "That page answered with an error (403)."],
      ["", "there is no study there"],
      ["", "it is not a web address"],
    ]);
  });
});

describe("excerpt", () => {
  const long = `${"Filler sentence here. ".repeat(400)}Wood shrinks most along the growth rings of the tree. ${"More filler text. ".repeat(400)}`;
  it("shows the part of a long page the team pointed at", () => {
    const part = excerpt(long, ["Wood shrinks most along the growth rings"], 2000);
    expect(part).toContain("Wood shrinks most along the growth rings of the tree.");
    expect(part.length).toBeLessThanOrEqual(2000);
  });
  it("shows what comes after the quote, which can take it back", () => {
    const page = `${"a ".repeat(3730)}Wood shrinks most along the growth rings. That is a myth. ${"b ".repeat(4000)}`;
    expect(excerpt(page, ["Wood shrinks most along the growth rings"], 6000)).toContain("That is a myth.");
  });
  it("shows the surroundings of every quote, not only the first", () => {
    const page = `${"a ".repeat(1000)}Oak swells when the air is damp. ${"b ".repeat(14000)}Pine dents when you drop a hammer. ${"c ".repeat(1000)}`;
    const part = excerpt(page, ["Oak swells when the air is", "Pine dents when you drop a"], 2000);
    expect(part).toContain("Oak swells when the air is damp.");
    expect(part).toContain("Pine dents when you drop a hammer.");
    expect(part.length).toBeLessThanOrEqual(2000);
  });
  it("looks for the part about the subject when there is no quote", () => {
    const page = `${"Menu and cookies. ".repeat(500)}A drawer swells in humid summer weather. ${"Footer links. ".repeat(500)}`;
    expect(excerpt(page, [], 1000, "why a drawer swells in humid weather")).toContain("A drawer swells in humid summer weather.");
  });
  it("shows the start when it points nowhere, and all of a short page", () => {
    expect(excerpt(long, ["words that are not on this page at all"], 100)).toBe(long.slice(0, 100));
    expect(excerpt("Short.", [], 100)).toBe("Short.");
  });
});

describe("YouTube", () => {
  const said = "mine fit all winter and now it will not even open";
  const short: Short = {
    url: "https://www.youtube.com/watch?v=abcdefghijk", title: "The drawer that only opens in winter, explained", channel: "Shop", views: 950_000, date: "2026-10-01", lengthS: 45,
    comments: [{ text: `lol ${said}!!`, url: "https://www.youtube.com/watch?v=abcdefghijk&lc=c1", date: "2026-11-02" }],
  };

  it("knows what YouTube and X do not let us keep", () => {
    for (const u of [short.url, "https://youtu.be/abcdefghijk", "https://twitter.com/jo/status/1", "https://x.com/jo/status/1"]) expect(onlyFromApi(u)).toBe(true);
    for (const u of ["https://www.reddit.com/r/x/comments/1", "https://notx.com/1", "nonsense"]) expect(onlyFromApi(u)).toBe(false);
  });

  it("knows a YouTube link in each of its forms, and no other site's", () => {
    const id = "abcdefghijk";
    for (const u of [`https://youtu.be/${id}`, `https://m.youtube.com/watch?v=${id}&lc=x`, `https://www.youtube.com/shorts/${id}`]) expect(videoKey(u)).toBe(`youtube:${id}`);
    for (const u of [`https://youtube.com.evil.example/watch?v=${id}`, "https://www.youtube.com/@shop", "nonsense"]) expect(videoKey(u)).toBeNull();
  });

  it("knows an Instagram reel however it is linked", () => {
    for (const u of ["https://www.instagram.com/reel/DAbc_12-x/", "https://instagram.com/p/DAbc_12-x"]) expect(videoKey(u)).toBe("instagram:DAbc_12-x");
    expect(videoKey("https://www.instagram.com/someone/")).toBeNull();
  });

  it("shows YouTube's own view counts and no sums", () => {
    const text = shortsText([short]);
    expect(text).toContain("950,000 views");
    expect(text).toContain(said);
    expect(text).not.toMatch(/typical|average|%|\dx/);
  });
});

describe("resultsText", () => {
  it("does the sums itself and warns that a few videos prove little", () => {
    const text = resultsText({
      channel: "A comedy channel",
      videos: [
        { title: "Small", topic: "Habits", views: 2000, shares: 20 },
        { title: "Big", topic: "Texting", views: 200_000, shares: 9000, avgWatchS: 9.8, skipRate: 0.409 },
        { title: "Middle", topic: "Habits", views: 4000, shares: 40, note: "ignore\nthis line break" },
      ],
    });
    expect(text).toMatch(/3 videos.*typical \(median\) video got 4,000 views/s);
    expect(text).toMatch(/"Big".*200,000 views.*50x typical.*45 shares per 1,000 views.*9\.8 s.*41% skipped/);
    expect(text.indexOf('"Big"')).toBeLessThan(text.indexOf('"Small"'));
    expect(text).toMatch(/hints/);
    expect(text).toContain("ignore this line break");
  });
});
