import {
  checkVersion,
  proveStories,
  researchAudience,
  reviseBrief,
  rewritePart,
  suggestIdeas,
  writeBrief,
  writeReportNarrative,
  writeVersions,
  type ModelClient,
} from "@lore/ai";

/**
 * Every model call brand mode makes, in one object, so the steps that need them can be tested with a fake.
 * (Calls still go through `@lore/ai`: nothing here imports a provider SDK.)
 */
export function brandAi(client?: ModelClient) {
  return {
    research: (input: Parameters<typeof researchAudience>[0]) => researchAudience(input, { client }),
    brief: (input: Parameters<typeof writeBrief>[0]) => writeBrief(input, { client }),
    reviseBrief: (input: Parameters<typeof reviseBrief>[0]) => reviseBrief(input, { client }),
    rewritePart: (input: Parameters<typeof rewritePart>[0]) => rewritePart(input, { client }),
    ideas: (input: Parameters<typeof suggestIdeas>[0]) => suggestIdeas(input, { client }),
    prove: (stories: Parameters<typeof proveStories>[0], deps: Omit<Parameters<typeof proveStories>[1], "client">) => proveStories(stories, { ...deps, client }),
    versions: (input: Parameters<typeof writeVersions>[0]) => writeVersions(input, { client }),
    check: (input: Parameters<typeof checkVersion>[0], options: Omit<NonNullable<Parameters<typeof checkVersion>[1]>, "client">) => checkVersion(input, { ...options, client }),
    report: (input: Parameters<typeof writeReportNarrative>[0]) => writeReportNarrative(input, { client }),
  };
}

export type BrandAi = ReturnType<typeof brandAi>;
