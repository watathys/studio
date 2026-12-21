import { describe, expect, it } from "vitest";
import { downloadCc0Sound, findCc0Sounds, getCc0Sound } from "../clients/openverse";

const audio = (over: Record<string, unknown> = {}) => ({
  id: "eab8a6e2-0ac8-4615-9e0d-ebde30523783",
  title: "Deep Whoosh #1",
  creator: "Kinoton",
  license: "cc0",
  source: "freesound",
  url: "https://cdn.freesound.org/previews/351/351256_2247456-hq.mp3",
  foreign_landing_url: "https://freesound.org/people/Kinoton/sounds/351256",
  duration: 3155,
  mature: false,
  tags: [{ name: "whoosh" }],
  ...over,
});

function answering(body: unknown, init: ResponseInit = {}) {
  const urls: string[] = [];
  const fetchImpl = (async (url: string | URL) => {
    urls.push(String(url));
    return body instanceof Uint8Array ? new Response(body as ConstructorParameters<typeof Response>[0], init) : Response.json(body, init);
  }) as typeof fetch;
  return { fetchImpl, urls };
}

describe("findCc0Sounds", () => {
  it("asks for Freesound and CC0 only", async () => {
    const { fetchImpl, urls } = answering({ results: [audio()] });
    const found = await findCc0Sounds("deep whoosh", { fetchImpl });
    const params = new URL(urls[0]!).searchParams;
    expect(params.get("source")).toBe("freesound");
    expect(params.get("license")).toBe("cc0");
    expect(found[0]).toMatchObject({ title: "Deep Whoosh #1", seconds: 3.155, tags: ["whoosh"] });
  });

  it.each([
    ["another license", { license: "by" }],
    ["another source", { source: "jamendo" }],
    ["a mature sound", { mature: true }],
    ["an uploader whose account is gone", { creator: "deleted_user_7146007" }],
    ["a file hosted elsewhere", { url: "https://example.com/a.mp3" }],
  ])("drops %s even when Openverse returns it", async (_what, over) => {
    const { fetchImpl } = answering({ results: [audio(over), audio()] });
    expect(await findCc0Sounds("x", { fetchImpl })).toHaveLength(1);
  });

  it("says when the daily searches are used up, and for how long", async () => {
    const { fetchImpl } = answering({}, { status: 429, headers: { "retry-after": "86035" } });
    await expect(findCc0Sounds("x", { fetchImpl })).rejects.toThrow(/limit is used up \(try again in about 24 h\)/);
  });
});

describe("getCc0Sound", () => {
  it("refuses a sound that is not CC0, and says why", async () => {
    const { fetchImpl } = answering(audio({ license: "by-nc" }));
    await expect(getCc0Sound("id", { fetchImpl })).rejects.toThrow(/license is by-nc/);
  });
});

describe("downloadCc0Sound", () => {
  const sound = { id: "x", title: "x", creator: "x", page: "", file: audio().url, seconds: 1, tags: [] };
  it("returns the file", async () => {
    const { fetchImpl } = answering(new Uint8Array([1, 2, 3]));
    expect(await downloadCc0Sound(sound, { fetchImpl })).toEqual(new Uint8Array([1, 2, 3]));
  });
  it("only downloads from Freesound", async () => {
    const { fetchImpl, urls } = answering(new Uint8Array([1]));
    await expect(downloadCc0Sound({ ...sound, file: "http://cdn.freesound.org/a.mp3" }, { fetchImpl })).rejects.toThrow(/not on Freesound/);
    expect(urls).toEqual([]);
  });
});
