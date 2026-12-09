import type { Brand, BrandItem } from "./schemas/brand";

/** The six steps of the business plan, and where one business is on them. Pure: the page decides what to show. */

export type StepId = "connect" | "brief" | "calendar" | "videos" | "posting" | "report";
export type StepState = "done" | "current" | "waiting";

export type LaunchStep = { id: StepId; title: string; state: StepState };

export type LaunchInput = {
  brand: Pick<Brand, "style_version_id" | "social_account_id" | "auto_post">;
  hasApprovedBrief: boolean;
  items: Pick<BrandItem, "status">[];
  reportCount: number;
};

const MADE: ReadonlySet<BrandItem["status"]> = new Set([
  "in_review",
  "approved",
  "rendering",
  "needs_attention",
  "scheduled",
  "posting",
  "posted",
  "failed",
]);

export const STEP_TITLES: Record<StepId, string> = {
  connect: "Connect your repo or site",
  brief: "Approve your Brand Brief",
  calendar: "Get a 30-day calendar",
  videos: "Get this week’s videos",
  posting: "Approve and auto-post",
  report: "Read your monthly report",
};

/** One line per step, from the business plan, so the founder always knows what each step gives them. */
export const STEP_PROMISE: Record<StepId, string> = {
  connect: "Lore reads what your business does and what it’s shipping.",
  brief: "Claude writes your tone, topics and audience. You approve it.",
  calendar: "Thirty days of video ideas, filled in for you.",
  videos: "Each week’s batch is written and made in your style.",
  posting: "Approve them in the queue; they post to Instagram on their day.",
  report: "How the posts did, and what to make next.",
};

export const STEP_ORDER: readonly StepId[] = ["connect", "brief", "calendar", "videos", "posting", "report"];

export function launchSteps({ brand, hasApprovedBrief, items, reportCount }: LaunchInput): LaunchStep[] {
  const planned = items.some((i) => i.status !== "skipped");
  const made = items.some((i) => MADE.has(i.status));
  const posting = items.some((i) => i.status === "posted") || (Boolean(brand.social_account_id) && brand.auto_post && made);

  const done: Record<StepId, boolean> = {
    connect: true,
    brief: hasApprovedBrief,
    calendar: hasApprovedBrief && planned,
    videos: made,
    posting,
    report: reportCount > 0,
  };

  const firstOpen = STEP_ORDER.find((id) => !done[id]);
  return STEP_ORDER.map((id) => ({ id, title: STEP_TITLES[id], state: done[id] ? "done" : id === firstOpen ? "current" : "waiting" }));
}

export function isLaunched(steps: LaunchStep[]): boolean {
  return steps.filter((s) => s.id !== "report").every((s) => s.state === "done");
}
