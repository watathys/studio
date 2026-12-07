import type { CheckStatus, SubmissionStatus } from "@lore/shared";
import { cn } from "@/lib/utils";

const SUBMISSION: Record<SubmissionStatus, { label: string; tone: string }> = {
  uploading: { label: "Uploading", tone: "bg-secondary" },
  queued: { label: "Waiting for checks", tone: "bg-secondary" },
  checking: { label: "Checking now", tone: "bg-secondary" },
  failed: { label: "Checks failed", tone: "bg-destructive text-white" },
  in_review: { label: "Waiting for review", tone: "bg-brand text-brand-foreground" },
  changes_requested: { label: "Changes requested", tone: "bg-destructive text-white" },
  rejected: { label: "Rejected", tone: "bg-destructive text-white" },
  approved: { label: "Approved", tone: "bg-foreground text-background" },
};

const CHECK: Record<CheckStatus, { label: string; tone: string }> = {
  running: { label: "Running", tone: "bg-secondary" },
  passed: { label: "Passed", tone: "bg-foreground text-background" },
  warn: { label: "Warnings", tone: "bg-brand text-brand-foreground" },
  failed: { label: "Failed", tone: "bg-destructive text-white" },
  skipped: { label: "Skipped", tone: "bg-secondary text-muted-foreground" },
};

function Pill({ label, tone }: { label: string; tone: string }) {
  return <span className={cn("inline-block rounded-full px-3 py-1 text-xs font-bold", tone)}>{label}</span>;
}

export const SubmissionBadge = ({ status }: { status: SubmissionStatus }) => <Pill {...SUBMISSION[status]} />;
export const CheckBadge = ({ status }: { status: CheckStatus }) => <Pill {...CHECK[status]} />;
