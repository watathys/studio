import { ShotListSchema, validateShotList, type Shot, type ShotList } from "@lore/shared";
import { formatZodIssues } from "../generate-json";
import { assembleShotList } from "./assemble";
import type { PlanProject } from "./types";

/** More than this many problems at once is noise: the first ones are enough to fix. */
const MAX_PROBLEMS = 30;

const cap = (problems: string[]): string[] =>
  problems.length <= MAX_PROBLEMS ? problems : [...problems.slice(0, MAX_PROBLEMS), `...and ${problems.length - MAX_PROBLEMS} more.`];

/** Builds the full ShotList from shots and runs every check. Problems are sentences for the model. */
export function buildAndCheck(shots: Shot[], project: PlanProject): { list: ShotList; problems: string[] } {
  const list = assembleShotList(shots, project);
  const parsed = ShotListSchema.safeParse(list);
  if (!parsed.success) return { list, problems: cap(formatZodIssues(parsed.error)) };
  return { list: parsed.data, problems: cap(validateShotList(parsed.data, project.pack).map((e) => e.message)) };
}
