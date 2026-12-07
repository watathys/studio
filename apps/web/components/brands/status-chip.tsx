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

const TONE: Partial<Record<BrandItem["status"], string>> = {
  in_review: "bg-brand text-brand-foreground",
  needs_attention: "bg-destructive text-white",
  failed: "bg-destructive text-white",
  posted: "bg-foreground text-background",
};

export function StatusChip({ status }: { status: BrandItem["status"] }) {
  return <span className={cn("rounded-full px-3 py-0.5 text-xs font-bold", TONE[status] ?? "bg-accent text-foreground")}>{LABEL[status]}</span>;
}
