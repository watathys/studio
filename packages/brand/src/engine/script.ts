import { AtonomError, openSources, StudyLookupError, TeamAnswerError, type ReadPage, type ResearchTeam, type Source, type WrittenVersion } from "@lore/ai";
import { HOOK_LETTERS, PLUGGED_KINDS, type BrandBrief, type ContentKind, type IdeaNotes, type ScriptBasis, type ScriptStage, type ScriptVersion, type VideoResults } from "@lore/shared";
import type { BrandAi } from "./ai";
import { BrandError } from "./errors";

type Log = (message: string, data?: Record<string, unknown>) => void;

/** What finding pages needs from outside. */
export type ResearchDeps = {
  /** The research team in Atonom. The name is shown in Atonom's list of jobs. */
  team: (brandName: string) => ResearchTeam;
  readPage: ReadPage;
};

export type ScriptInput = {
  brandName: string;
  brief: BrandBrief;
  kind: ContentKind;
  /** The approved idea, with its plan. */
  topic: string;
  /** What came with the idea: what to look up, and pages that were already checked. */
  notes: IdeaNotes;
  founderNote?: string;
  lengthS: number;
  results?: VideoResults;
  /** How this client's last videos opened. */
  earlierHooks?: readonly string[];
  now: Date;
  onStage?: (stage: ScriptStage) => void;
  log?: Log;
};

/** Every version of one video, the recommended one first, and what they rest on together. */
export type WrittenScript = { versions: [ScriptVersion, ...ScriptVersion[]]; basis: ScriptBasis };

/** More pages than this make a script slower and no better. */
const MAX_PAGES = 6;
const TOP_SCORE = 5;

/** What has to be looked up. Ideas from before 2026-12-28 do not say, so for those the kind of video decides. */
function questionOf({ kind, topic, notes }: ScriptInput): string | null {
  if (notes.look_up !== undefined) return notes.look_up;
  return PLUGGED_KINDS.has(kind) ? topic : null;
}

/** What Atonom finds, or nothing when it fails: only a true story without pages of its own cannot do without. */
async function linksFromTeam(deps: ResearchDeps, input: ScriptInput, question: string): Promise<string[]> {
  const { brandName, brief, now, kind, notes, log } = input;
  try {
    const found = await deps.team(brandName).sources({ brief, today: now.toISOString().slice(0, 10), question });
    return found.map((s) => s.link);
  } catch (e: unknown) {
    const unreachable = e instanceof AtonomError || e instanceof TeamAnswerError;
    if (!unreachable) throw e;
    // The details are kept as the cause: they name ids and services that mean nothing to a founder.
    if (kind === "history_story" && notes.sources.length === 0) throw new BrandError("The research team in Atonom did not answer. Try again in a few minutes.", { cause: e });
    log?.("the research team found no pages", { error: e.message });
    return [];
  }
}

const isUsable = (s: Source): boolean => !s.error && !s.retracted;

/** Opens the pages this video rests on. A video about the product alone has none. */
async function findPages(deps: ResearchDeps, input: ScriptInput): Promise<Source[]> {
  const question = questionOf(input);
  const saved = input.notes.sources.map((s) => s.url);
  if (question === null && saved.length === 0) return [];
  input.onStage?.("research");
  const found = question === null ? [] : await linksFromTeam(deps, input, question);
  try {
    const sources = [...(await openSources([...saved, ...found].slice(0, MAX_PAGES), { readPage: deps.readPage })).values()];
    if (input.kind === "history_story" && !sources.some(isUsable)) throw new BrandError("No page could be opened that tells this story, so nothing was written. Try again, or pick another idea.");
    return sources;
  } catch (e: unknown) {
    if (e instanceof StudyLookupError) throw new BrandError("The library of studies did not answer. Try again in a few minutes.", { cause: e });
    throw e;
  }
}

const asVersion = ({ name, lines, hooks, recommended }: WrittenVersion): ScriptVersion => ({
  name,
  lines,
  hooks: hooks.slice(0, HOOK_LETTERS.length).map((h, i) => ({ letter: HOOK_LETTERS[i]!, formula: name, spoken: h.spoken, on_screen: h.on_screen, score: Math.max(1, TOP_SCORE - i) })),
  recommended,
  decision: null,
  proof: [],
  sheet: [],
  legends: [],
});

/** Writes one video in a few versions: finds pages when it is about something real, and then writes once. Facts are checked later, on the version the owner picks. */
export async function writeScript({ ai, ...deps }: ResearchDeps & { ai: Pick<BrandAi, "versions"> }, input: ScriptInput): Promise<WrittenScript> {
  const { brief, kind, topic, notes, founderNote, lengthS, earlierHooks, results } = input;
  const sources = await findPages(deps, input);
  input.onStage?.("write");
  const written = await ai.versions({ brief, kind, topic, founderNote, lengthS, earlierHooks, results, sources: sources.filter(isUsable) });
  const [first, ...others] = written.map(asVersion);
  if (!first) throw new BrandError("No script came out good enough. Try again.");
  return {
    versions: [first, ...others],
    basis: {
      question: notes.look_up ?? "",
      why: "",
      proof: [],
      sources: sources.map((s) => ({ url: s.url, title: s.title, problem: s.error })),
      quotes: [],
      lessons: [],
      patterns: [],
      tries: 1,
      decision: null,
      sheet: [],
      versions: [],
    },
  };
}
