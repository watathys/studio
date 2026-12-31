import type { BrandItem } from "./schemas/brand";

/** The six steps from connecting to the first report, and where one business is on them. Pure: the page decides what to show. */

export type StepId = "connect" | "brief" | "ideas" | "videos" | "calendar" | "report";
export type StepState = "done" | "current" | "waiting";

export type LaunchStep = { id: StepId; title: string; state: StepState };

export type LaunchInput = {
  hasApprovedBrief: boolean;
  items: Pick<BrandItem, "status">[];
  reportCount: number;
};

type Status = BrandItem["status"];
const NOT_APPROVED: ReadonlySet<Status> = new Set(["idea", "saved", "skipped"]);
const FINISHED: ReadonlySet<Status> = new Set(["finished", "scheduled", "posted"]);
const ON_A_DAY: ReadonlySet<Status> = new Set(["scheduled", "posted"]);

export const STEP_TITLES: Record<StepId, string> = {
  connect: "Connect your repo or site",
  brief: "Approve your Brand Brief",
  ideas: "Approve your first idea",
  videos: "Finish your first video",
  calendar: "Pick the day it goes out",
  report: "Read your monthly report",
};

/** One line per step, so the founder always knows what each step gives them. */
export const STEP_PROMISE: Record<StepId, string> = {
  connect: "Lore reads what your business does and what it’s shipping.",
  brief: "Claude writes your tone, topics and audience. You approve it.",
  ideas: "Keep the video ideas you like. Each one gets a script.",
  videos: "Generate the video, correct it up to twice, then make the final.",
  calendar: "It posts to Instagram, TikTok and YouTube on its day.",
  report: "How the posts did, and what to make next.",
};

export const STEP_ORDER: readonly StepId[] = ["connect", "brief", "ideas", "videos", "calendar", "report"];

export function launchSteps({ hasApprovedBrief, items, reportCount }: LaunchInput): LaunchStep[] {
  const done: Record<StepId, boolean> = {
    connect: true,
    brief: hasApprovedBrief,
    ideas: items.some((i) => !NOT_APPROVED.has(i.status)),
    videos: items.some((i) => FINISHED.has(i.status)),
    calendar: items.some((i) => ON_A_DAY.has(i.status)),
    report: reportCount > 0,
  };

  const firstOpen = STEP_ORDER.find((id) => !done[id]);
  return STEP_ORDER.map((id) => ({ id, title: STEP_TITLES[id], state: done[id] ? "done" : id === firstOpen ? "current" : "waiting" }));
}

export function isLaunched(steps: LaunchStep[]): boolean {
  return steps.filter((s) => s.id !== "report").every((s) => s.state === "done");
}
