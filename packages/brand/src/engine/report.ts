import { monthStart } from "../calendar/time";
import { computeReportStats } from "../report/stats";
import type { BrandAi } from "./ai";
import { BrandError } from "./week";
import type { ReportStore } from "./store";

export type ReportDeps = { store: ReportStore; ai: BrandAi };

/** The month before `date`: `2026-12-03` gives `2026-11-01`. */
export const previousMonth = (date: string): string => monthStart(date, 1);

/**
 * Makes (or remakes) the report for one month: the numbers, then the model's reading of them. If the reading fails the
 * numbers are still saved; run it again to get the reading.
 */
export async function makeReport(deps: ReportDeps, input: { brandId: string; month: string }): Promise<{ narrativeError?: string; posted: number }> {
  const { store, ai } = deps;
  const brand = await store.loadBrand(input.brandId);
  const brief = await store.loadApprovedBrief(brand.id);
  if (!brief) throw new BrandError("Approve the Brand Brief first.");

  const { planned, posts } = await store.loadMonth(brand.id, input.month);
  const followers = await store.followerRange(brand.social_account_id, input.month);
  const stats = computeReportStats({ period: input.month, planned, posts, followers });

  let narrative = null;
  let narrativeError: string | undefined;
  if (stats.posted > 0) {
    try {
      narrative = await ai.report({ brief: brief.body, stats });
    } catch (e) {
      narrativeError = e instanceof Error ? e.message : String(e);
    }
  }
  await store.saveReport(brand.id, input.month, stats, narrative);
  return { narrativeError, posted: stats.posted };
}
