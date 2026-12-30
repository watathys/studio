import type { BrandBrief } from "@lore/shared";
import { z } from "zod";
import { brandBriefText } from "../brand-mode/context";
import { runSpecialist, type AtonomOptions } from "../clients/atonom";
import { sourceKey } from "../fact-check/open-sources";
import { quoteIsIn } from "../fact-check/quotes";
import { onlyFromApi } from "../fact-check/shorts";
import { block, join } from "../prompt-text";
import { COMPLAINT_SCOUT, SEARCHER, SOURCE_FINDER, type Employee } from "./employees";
import { parseAnswer, readResults, TeamAnswerError, type FoundPage } from "./read-answer";
import { findTeam } from "./set-up";

/** Gives one employee a message and returns what it writes. */
export type Ask = (employee: Employee, message: string) => Promise<string>;

/** One search call gives about two results per query. */
const MAX_QUERIES = 10;
/** An answer that cannot be read is asked for once more. */
const READ_TRIES = 2;

const text = z.string().trim();
const QueriesSchema = z.object({ queries: z.array(text.min(1)).min(1) });
const SourcesSchema = z.object({ sources: z.array(z.object({ title: text.default(""), link: text })).default([]) });
const ComplaintSchema = z.object({ about: text.min(1), quote: text.min(1), url: text, date: z.string().nullable().default(null) });
const ComplaintsSchema = z.object({ complaints: z.array(ComplaintSchema).default([]) });

/** Something somebody from the audience really wrote. */
export type Complaint = z.infer<typeof ComplaintSchema>;
export type PageLink = z.infer<typeof SourcesSchema>["sources"][number];

type About = { brief: BrandBrief; /** YYYY-MM-DD */ today: string };

/** What Atonom does for the studio: it looks things up. Claude does the thinking up and the writing. */
export type ResearchTeam = {
  /** Runs these searches and gives back what came up. */
  search: (queries: readonly string[]) => Promise<FoundPage[]>;
  /** Finds pages worth trusting about one subject. */
  sources: (about: About & { question: string }) => Promise<PageLink[]>;
  /** Finds what the client's audience really complains about, in their own words. */
  complaints: (about: About) => Promise<Complaint[]>;
};

async function get<T>(ask: Ask, employee: Employee, message: string, read: (answer: string) => T): Promise<T> {
  for (let n = 1; ; n++) {
    const answer = await ask(employee, message);
    try {
      return read(answer);
    } catch (e: unknown) {
      if (!(e instanceof TeamAnswerError)) throw e;
      if (n >= READ_TRIES) throw new TeamAnswerError(`${employee.name}: ${e.message}`);
    }
  }
}

async function search(ask: Ask, queries: readonly string[]): Promise<FoundPage[]> {
  if (queries.length === 0) return [];
  const list = queries.slice(0, MAX_QUERIES).map((q) => `- ${q}`).join("\n");
  const results = await get(ask, SEARCHER, `The queries:\n${list}`, readResults);
  // Links that only lead back through Google cannot be opened.
  return results.filter((r) => !/^https?:\/\/(www\.)?google\./i.test(r.link));
}

const foundText = (results: readonly FoundPage[]): string =>
  results.length > 0 ? results.map((r) => `${r.title}${r.date ? ` (${r.date})` : ""}\n${r.link}\n${r.text}`).join("\n\n") : "The search gave nothing.";

/** One employee says what to search for, the Searcher runs it, and the same employee chooses from what came back. */
async function searchFor<T>(ask: Ask, employee: Employee, message: string, schema: z.ZodType<T>): Promise<{ answer: T; results: FoundPage[] }> {
  const { queries } = await get(ask, employee, message, (a) => parseAnswer(a, QueriesSchema));
  const results = await search(ask, queries);
  return { answer: await get(ask, employee, join([message, block("found", foundText(results))]), (a) => parseAnswer(a, schema)), results };
}

const clientText = ({ brief, today }: About): string => join([`Today is ${today}.`, block("client", brandBriefText(brief))]);

/** The team, with any way of asking its people. */
export function teamThat(ask: Ask): ResearchTeam {
  return {
    search: (queries) => search(ask, queries),
    async sources({ question, ...about }) {
      const { answer, results } = await searchFor(ask, SOURCE_FINDER, join([clientText(about), block("question", question)]), SourcesSchema);
      // A link nobody found is one from memory, and those lead anywhere.
      const links = new Set(results.map((r) => sourceKey(r.link)));
      return answer.sources.filter((s) => links.has(sourceKey(s.link)));
    },
    async complaints(about) {
      const { answer, results } = await searchFor(ask, COMPLAINT_SCOUT, clientText(about), ComplaintsSchema);
      // The words have to be in the result they link to. YouTube and X do not let us keep what people wrote there.
      return answer.complaints.filter((c) => !onlyFromApi(c.url) && results.some((r) => sourceKey(r.link) === sourceKey(c.url) && quoteIsIn(c.quote, r.text)));
    },
  };
}

/** The research team in Atonom. `name` is shown in Atonom's list of jobs. */
export function researchTeam(name: string, options: AtonomOptions): ResearchTeam {
  // Looked up once: the same few people do every job of this run.
  let ids: ReturnType<typeof findTeam> | undefined;
  return teamThat(async (employee, payload) => {
    ids ??= findTeam(options).catch((e: unknown) => {
      ids = undefined; // try again next time instead of failing for the rest of the run
      throw e;
    });
    const team = await ids;
    return runSpecialist({ specialistId: team.get(employee.name) ?? "", name, payload }, options);
  });
}
