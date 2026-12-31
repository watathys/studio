import type { BrandItem } from "@lore/shared";
import { cn } from "@/lib/utils";

const LABEL: Record<BrandItem["status"], string> = {
  idea: "Idea",
  saved: "Saved for later",
  skipped: "Rejected",
  scripting: "Writing the script",
  in_review: "Script ready",
  approved: "Generating",
  draft_ready: "Ready to review",
  rendering: "Making the final",
  finished: "Needs a day",
  scheduled: "Scheduled",
  posted: "Posted",
  failed: "Stopped",
};

const WAITS = "bg-accent-subtle text-accent ring-accent-border";
const WORKING = "bg-canvas-subtle text-ink-secondary ring-border";

/** Colour carries meaning, never alone: blue waits for you, red is stuck, green has a day, dark is out, grey needs nothing. */
export const STATUS_TONE: Record<BrandItem["status"], string> = {
  idea: WORKING,
  saved: WORKING,
  skipped: WORKING,
  scripting: WORKING,
  in_review: WAITS,
  approved: WORKING,
  draft_ready: WAITS,
  rendering: WORKING,
  finished: WAITS,
  scheduled: "bg-risk-safe-bg text-risk-safe ring-risk-safe-border",
  posted: "bg-navy-950 text-canvas ring-navy-950",
  failed: "bg-risk-caution-bg text-risk-caution ring-risk-caution-border",
};

export const STATUS_LABEL = LABEL;

export function StatusChip({ status }: { status: BrandItem["status"] }) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-medium ring-1 ring-inset", STATUS_TONE[status])}>
      {LABEL[status]}
    </span>
  );
}
