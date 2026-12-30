import { z } from "zod";
import type { FetchLike } from "./elevenlabs";

/**
 * Looks up the real title and abstract of PubMed studies. Europe PMC carries every PubMed record and answers in JSON
 * without a key. A lookup that fails throws: a study nobody could open must never count as checked.
 */
const API = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";
const TIMEOUT_MS = 30_000;
const TRIES = 2;
const RETRY_DELAY_MS = 1500;
const PAGE_SIZE = 100;

export class StudyLookupError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "StudyLookupError";
  }
}

export type Study = {
  /** The number in its PubMed link. */
  id: string;
  title: string;
  year: string | null;
  /** Plain text. Empty when the record has none. */
  abstract: string;
  retracted: boolean;
};

const RecordSchema = z.object({
  id: z.string(),
  title: z.string().default(""),
  pubYear: z.string().optional(),
  abstractText: z.string().optional(),
  pubTypeList: z.object({ pubType: z.union([z.string(), z.array(z.string())]) }).optional(),
});
const AnswerSchema = z.object({ resultList: z.object({ result: z.array(RecordSchema) }) });

/** The ways a study in PubMed is linked, by host. A link we did not know would be read as a page, with no retraction check. */
const STUDY_PATHS: Readonly<Record<string, RegExp>> = {
  "pubmed.ncbi.nlm.nih.gov": /^\/([1-9]\d{0,8})\/?$/,
  "www.ncbi.nlm.nih.gov": /^\/pubmed\/([1-9]\d{0,8})\/?$/,
  "ncbi.nlm.nih.gov": /^\/pubmed\/([1-9]\d{0,8})\/?$/,
  "europepmc.org": /^\/(?:article|abstract)\/med\/([1-9]\d{0,8})\/?$/i,
};

/** The study number in a link to PubMed, or null when the link is not one. */
export function studyIdFromUrl(url: string): string | null {
  try {
    const { protocol, host, pathname } = new URL(url);
    if (protocol !== "https:" && protocol !== "http:") return null;
    return STUDY_PATHS[host]?.exec(pathname)?.[1] ?? null;
  } catch {
    return null;
  }
}

const ENTITIES: Readonly<Record<string, string>> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'", nbsp: " " };

/** Headings become words of their own; other tags (italics, subscripts) sit inside a word and just go. */
const plainText = (html: string): string =>
  html
    .replace(/<\/?(h\d|p|br|div|li|ul|ol)\b[^<>]*>/gi, " ")
    .replace(/<\/?[a-z][^<>]*>/gi, "")
    .replace(/&(lt|gt|amp|quot|apos|nbsp);/g, (_, name: string) => ENTITIES[name] ?? " ")
    .replace(/\s+/g, " ")
    .trim();

function toStudy(r: z.infer<typeof RecordSchema>): Study {
  const types = [r.pubTypeList?.pubType ?? []].flat();
  return {
    id: r.id,
    title: plainText(r.title),
    year: r.pubYear ?? null,
    abstract: plainText(r.abstractText ?? ""),
    retracted: types.some((t) => /retract/i.test(t)),
  };
}

type Options = { fetchImpl?: FetchLike; retryDelayMs?: number };

async function ask(url: string, fetchImpl: FetchLike): Promise<Study[]> {
  const res = await fetchImpl(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new StudyLookupError(`Europe PMC answered ${res.status}`);
  return AnswerSchema.parse(await res.json()).resultList.result.map(toStudy);
}

/** The studies that exist, by number. One that is missing from the answer does not exist. */
export async function fetchStudies(
  ids: readonly string[],
  { fetchImpl = fetch, retryDelayMs = RETRY_DELAY_MS }: Options = {},
): Promise<ReadonlyMap<string, Study>> {
  const wanted = new Set(ids.filter((id) => /^\d{1,9}$/.test(id)));
  if (wanted.size === 0) return new Map();
  if (wanted.size > PAGE_SIZE) throw new StudyLookupError(`${wanted.size} studies is too many to look up at once`);
  const params = new URLSearchParams({
    query: `SRC:MED AND (${[...wanted].map((id) => `EXT_ID:${id}`).join(" OR ")})`,
    resultType: "core",
    format: "json",
    pageSize: String(PAGE_SIZE),
  });

  let cause: unknown;
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    try {
      const studies = await ask(`${API}?${params}`, fetchImpl);
      return new Map(studies.filter((s) => wanted.has(s.id)).map((s) => [s.id, s]));
    } catch (e: unknown) {
      cause = e;
      if (attempt < TRIES) await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }
  const reason = cause instanceof Error ? cause.message : String(cause);
  throw new StudyLookupError(`Could not look up the studies, so nothing was checked: ${reason}`, { cause });
}
