import {
  fillCalendar,
  generateHooks,
  generateScript,
  researchAudience,
  writeBrief,
  writeCaption,
  writeReportNarrative,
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
    calendar: (input: Parameters<typeof fillCalendar>[0]) => fillCalendar(input, { client }),
    script: (input: Parameters<typeof generateScript>[0], options: Omit<NonNullable<Parameters<typeof generateScript>[1]>, "client">) =>
      generateScript(input, { ...options, client }),
    hooks: (lines: Parameters<typeof generateHooks>[0], options: Omit<NonNullable<Parameters<typeof generateHooks>[1]>, "client">) =>
      generateHooks(lines, { ...options, client }),
    caption: (input: Parameters<typeof writeCaption>[0]) => writeCaption(input, { client }),
    report: (input: Parameters<typeof writeReportNarrative>[0]) => writeReportNarrative(input, { client }),
  };
}

export type BrandAi = ReturnType<typeof brandAi>;
