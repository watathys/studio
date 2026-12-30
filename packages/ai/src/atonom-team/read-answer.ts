import { z } from "zod";
import { formatZodIssues } from "../generate-json";

/** An answer from Atonom that cannot be used. */
export class TeamAnswerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TeamAnswerError";
  }
}

/** Reads the JSON out of an answer, with or without a code fence or words around it. */
export function parseAnswer<T>(answer: string, schema: z.ZodType<T>): T {
  const start = answer.indexOf("{");
  const end = answer.lastIndexOf("}");
  if (start < 0 || end <= start) throw new TeamAnswerError("The answer has no JSON in it.");
  let json: unknown;
  try {
    json = JSON.parse(answer.slice(start, end + 1));
  } catch (e: unknown) {
    throw new TeamAnswerError(`The answer is not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new TeamAnswerError(`The answer does not have the agreed shape: ${formatZodIssues(parsed.error).join("; ")}`);
  return parsed.data;
}

const text = z.string().trim();
const PageSchema = z.object({ title: text.default(""), link: text.regex(/^https?:\/\//i), text: text.default(""), date: z.string().nullable().default(null) });
/** One search result, as the Searcher copied it. */
export type FoundPage = z.infer<typeof PageSchema>;

/** An object with no other object in it. Every search result is one. */
const FLAT_OBJECT = /\{[^{}]*\}/g;

const asPage = (value: unknown): FoundPage[] => {
  const parsed = PageSchema.safeParse(value);
  return parsed.success ? [parsed.data] : [];
};

function readObject(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    // One result that was cut off. The others are still good.
    return null;
  }
}

/**
 * The results in the Searcher's answer. It often forgets the last bracket or wraps its answer in tags, and then the
 * whole list was lost and the next in line got nothing. So when the list does not read, every result that is complete
 * is picked out by itself.
 */
export function readResults(answer: string): FoundPage[] {
  try {
    return parseAnswer(answer, z.object({ results: z.array(z.unknown()) })).results.flatMap(asPage);
  } catch (e: unknown) {
    if (!(e instanceof TeamAnswerError)) throw e;
    const pages = (answer.match(FLAT_OBJECT) ?? []).map(readObject).flatMap(asPage);
    if (pages.length === 0) throw e;
    return pages;
  }
}
