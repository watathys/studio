import { describe, expect, it } from "vitest";
import { ensureVoiceUsable, filterListings, findVoices, VoiceUnavailableError, type VoiceListing } from "../clients/elevenlabs-library";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const OWNER = "a".repeat(64);

describe("findVoices", () => {
  it("asks the library with the filters and maps the answer", async () => {
    let url = "";
    const fetchImpl = (async (u: string) => {
      url = u;
      return json({
        has_more: true,
        total_count: 120,
        voices: [
          { public_owner_id: OWNER, voice_id: "esmIoWV5fXY1PMEJZPOz", name: "Lovel", accent: "british", gender: "male", age: "young", use_case: "narrative_story", preview_url: "https://x/y.mp3", language: "en", category: "professional" },
          { nonsense: true },
        ],
      });
    }) as unknown as typeof fetch;

    const page = await findVoices({ search: "documentary", gender: "male", accent: "british", useCase: "narrative_story", sort: "newest", page: 2 }, { apiKey: "k", fetchImpl });
    const q = new URL(url).searchParams;
    expect(new URL(url).pathname).toBe("/v1/shared-voices");
    expect(Object.fromEntries(q)).toMatchObject({ search: "documentary", gender: "male", accent: "british", use_cases: "narrative_story", sort: "created_date", page: "2" });
    expect(page).toMatchObject({ hasMore: true, total: 120 });
    expect(page.voices).toHaveLength(1);
    expect(page.voices[0]).toMatchObject({ id: "esmIoWV5fXY1PMEJZPOz", publicOwnerId: OWNER, accent: "british", inAccount: false, description: "" });
  });

  it("filters the account's own voices by their labels", async () => {
    const fetchImpl = (async () =>
      json({
        voices: [
          { voice_id: "O25OBJSCm417f6WHn13t", name: "Odom", category: "professional", labels: { gender: "male", accent: "american" } },
          { voice_id: "cgSgspJ2msm6clMCkdW9", name: "Jessica", category: "premade", labels: { gender: "female", accent: "american" } },
        ],
      })) as unknown as typeof fetch;
    const page = await findVoices({ scope: "mine", gender: "female" }, { apiKey: "k", fetchImpl });
    expect(page.voices.map((v) => v.name)).toEqual(["Jessica"]);
    expect(page.voices[0]!.inAccount).toBe(true);
  });

  it("keeps the page size and page inside sane bounds", async () => {
    let url = "";
    const fetchImpl = (async (u: string) => ((url = u), json({ voices: [] }))) as unknown as typeof fetch;
    await findVoices({ pageSize: 9999, page: -4 }, { apiKey: "k", fetchImpl });
    expect(Object.fromEntries(new URL(url).searchParams)).toMatchObject({ page_size: "50", page: "0" });
  });
});

describe("ensureVoiceUsable", () => {
  const calls: { url: string; method: string }[] = [];
  const stub = (answers: Response[]) =>
    (async (u: string, init?: RequestInit) => {
      calls.push({ url: u, method: init?.method ?? "GET" });
      return answers.shift()!;
    }) as unknown as typeof fetch;

  it("leaves a voice the account already has alone", async () => {
    calls.length = 0;
    expect(await ensureVoiceUsable({ id: "O25OBJSCm417f6WHn13t" }, { apiKey: "k", fetchImpl: stub([json({})]) })).toEqual({ added: false });
    expect(calls).toHaveLength(1);
  });

  it("adds a library voice the account does not have", async () => {
    calls.length = 0;
    const fetchImpl = stub([json({ detail: { code: "voice_not_found" } }, 400), json({ voice_id: "esmIoWV5fXY1PMEJZPOz" })]);
    expect(await ensureVoiceUsable({ id: "esmIoWV5fXY1PMEJZPOz", publicOwnerId: OWNER, name: "Lovel" }, { apiKey: "k", fetchImpl })).toEqual({ added: true });
    expect(calls[1]).toEqual({ url: `https://api.elevenlabs.io/v1/voices/add/${OWNER}/esmIoWV5fXY1PMEJZPOz`, method: "POST" });
  });

  it("says so when the account has no free voice slot", async () => {
    const fetchImpl = stub([json({}, 400), json({ detail: { code: "voice_limit_reached" } }, 400)]);
    await expect(ensureVoiceUsable({ id: "esmIoWV5fXY1PMEJZPOz", publicOwnerId: OWNER }, { apiKey: "k", fetchImpl })).rejects.toThrow(/voice slots/);
  });

  it("refuses a voice it cannot add and a malformed id", async () => {
    await expect(ensureVoiceUsable({ id: "esmIoWV5fXY1PMEJZPOz" }, { apiKey: "k", fetchImpl: stub([json({}, 400)]) })).rejects.toBeInstanceOf(VoiceUnavailableError);
    await expect(ensureVoiceUsable({ id: "../x" }, { apiKey: "k" })).rejects.toBeInstanceOf(VoiceUnavailableError);
  });
});

describe("filterListings", () => {
  const voice = (over: Partial<VoiceListing>): VoiceListing => ({
    id: "x".repeat(20), publicOwnerId: null, name: "Voice", description: "", previewUrl: null, gender: null, age: null, accent: null,
    useCase: null, descriptive: null, language: null, category: null, inAccount: false, ...over,
  });
  const list = [
    voice({ id: "a".repeat(20), name: "Nathaniel", description: "Deep documentary narrator", gender: "male", accent: "british", useCase: "informative_educational" }),
    voice({ id: "b".repeat(20), name: "Ruth", description: "Warm and friendly", gender: "female", accent: "american", useCase: "narrative_story" }),
  ];

  it("filters by tags, ignoring case", () => {
    expect(filterListings(list, { gender: "MALE" }).map((v) => v.name)).toEqual(["Nathaniel"]);
    expect(filterListings(list, { accent: "american", useCase: "narrative_story" }).map((v) => v.name)).toEqual(["Ruth"]);
    expect(filterListings(list, {})).toHaveLength(2);
  });

  it("searches name, description and tags, every word having to match", () => {
    expect(filterListings(list, { search: "documentary" }).map((v) => v.name)).toEqual(["Nathaniel"]);
    expect(filterListings(list, { search: "deep british" }).map((v) => v.name)).toEqual(["Nathaniel"]);
    expect(filterListings(list, { search: "narrative story" }).map((v) => v.name)).toEqual(["Ruth"]);
    expect(filterListings(list, { search: "deep american" })).toEqual([]);
  });
});
