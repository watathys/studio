import { describe, expect, it } from "vitest";
import { StudyLookupError, fetchStudies, studyIdFromUrl } from "../clients/europepmc";

const record = (over: Record<string, unknown> = {}) => ({
  id: "30371902",
  title: "The <i>long-term</i> memory benefits of a daytime nap.",
  pubYear: "2019",
  abstractText: "<h4>Results</h4>Memory was better (p &lt; 0.05) after a nap.<h4>Conclusions</h4>Naps help.",
  pubTypeList: { pubType: ["Journal Article"] },
  ...over,
});

function answering(...responses: (() => Response)[]) {
  const urls: string[] = [];
  const fetchImpl = (async (url: string | URL) => {
    urls.push(String(url));
    return (responses[urls.length - 1] ?? responses.at(-1)!)();
  }) as typeof fetch;
  return { fetchImpl, urls };
}
const found = (...result: unknown[]) => () => Response.json({ resultList: { result } });
const noWait = { retryDelayMs: 0 };

describe("studyIdFromUrl", () => {
  it("reads the number from a PubMed link", () => {
    expect(studyIdFromUrl("https://pubmed.ncbi.nlm.nih.gov/30371902/")).toBe("30371902");
    expect(studyIdFromUrl("https://pubmed.ncbi.nlm.nih.gov/30371902")).toBe("30371902");
  });

  it.each([
    "http://pubmed.ncbi.nlm.nih.gov/30371902/",
    "https://www.ncbi.nlm.nih.gov/pubmed/30371902",
    "https://europepmc.org/article/MED/30371902",
    "https://europepmc.org/abstract/med/30371902",
  ])("knows %s is the same study, so its retraction and title are checked", (url) => {
    expect(studyIdFromUrl(url)).toBe("30371902");
  });

  it.each([
    "https://pubmed.ncbi.nlm.nih.gov/?term=cramming",
    "https://pubmed.ncbi.nlm.nih.gov.evil.example/30371902/",
    "https://www.google.com/url?q=https://pubmed.ncbi.nlm.nih.gov/30371902/",
    "https://example.com/30371902",
    "https://pubmed.ncbi.nlm.nih.gov/030371902/",
    "not a link",
    "",
  ])("refuses %s", (url) => expect(studyIdFromUrl(url)).toBeNull());
});

describe("fetchStudies", () => {
  it("returns the plain text of each study", async () => {
    const { fetchImpl, urls } = answering(found(record()));
    const studies = await fetchStudies(["30371902"], { fetchImpl });
    expect(studies.get("30371902")).toEqual({
      id: "30371902",
      title: "The long-term memory benefits of a daytime nap.",
      year: "2019",
      abstract: "Results Memory was better (p < 0.05) after a nap. Conclusions Naps help.",
      retracted: false,
    });
    expect(new URL(urls[0]!).searchParams.get("query")).toBe("SRC:MED AND (EXT_ID:30371902)");
  });

  it("leaves out a study that does not exist", async () => {
    const { fetchImpl } = answering(found());
    expect((await fetchStudies(["99999999"], { fetchImpl })).size).toBe(0);
  });

  it("ignores a study nobody asked for", async () => {
    const { fetchImpl } = answering(found(record({ id: "1" })));
    expect((await fetchStudies(["30371902"], { fetchImpl })).size).toBe(0);
  });

  it("marks a retracted study", async () => {
    const { fetchImpl } = answering(found(record({ pubTypeList: { pubType: ["Journal Article", "Retracted Publication"] } })));
    expect((await fetchStudies(["30371902"], { fetchImpl })).get("30371902")?.retracted).toBe(true);
  });

  it("copes with a study that has no abstract", async () => {
    const { fetchImpl } = answering(found(record({ abstractText: undefined, pubTypeList: undefined })));
    expect((await fetchStudies(["30371902"], { fetchImpl })).get("30371902")?.abstract).toBe("");
  });

  it("asks nothing when there is nothing to look up", async () => {
    const { fetchImpl, urls } = answering(found());
    await fetchStudies([], { fetchImpl });
    expect(urls).toHaveLength(0);
  });

  it("tries once more, then fails instead of passing the study", async () => {
    const down = answering(() => new Response("", { status: 503 }));
    await expect(fetchStudies(["30371902"], { fetchImpl: down.fetchImpl, ...noWait })).rejects.toThrow(StudyLookupError);
    expect(down.urls).toHaveLength(2);

    const recovers = answering(() => new Response("", { status: 503 }), found(record()));
    expect((await fetchStudies(["30371902"], { fetchImpl: recovers.fetchImpl, ...noWait })).size).toBe(1);
  });

  it("fails on an answer it cannot read", async () => {
    const { fetchImpl } = answering(() => Response.json({ surprise: true }));
    await expect(fetchStudies(["30371902"], { fetchImpl, ...noWait })).rejects.toThrow(StudyLookupError);
  });
});
