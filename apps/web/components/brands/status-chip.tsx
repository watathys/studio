import type { BrandItem } from "@lore/shared";
import { cn } from "@/lib/utils";

const LABEL: Record<BrandItem["status"], string> = {
  idea: "Idea",
  skipped: "Dropped",
  in_review: "Waiting for you",
  approved: "Approved, getting ready",
  rendering: "Rendering",
  needs_attention: "Needs you",
  scheduled: "Scheduled",
  posting: "Posting",
  posted: "Posted",
  failed: "Failed",
};

/** Colour carries meaning, never alone: blue waits for you, red is stuck, green is out, grey is not made yet. */
export const STATUS_TONE: Record<BrandItem["status"], string> = {
  idea: "bg-canvas-subtle text-ink-secondary ring-border",
  skipped: "bg-canvas-subtle text-ink-faint ring-border line-through",
  in_review: "bg-accent-subtle text-accent ring-accent-border",
  approved: "bg-risk-safe-bg text-risk-safe ring-risk-safe-border",
  rendering: "bg-risk-review-bg text-risk-review ring-risk-review-border",
  needs_attention: "bg-risk-caution-bg text-risk-caution ring-risk-caution-border",
  scheduled: "bg-risk-safe-bg text-risk-safe ring-risk-safe-border",
  posting: "bg-risk-safe-bg text-risk-safe ring-risk-safe-border",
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
