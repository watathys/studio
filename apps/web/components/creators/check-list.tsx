import { CHECK_LABELS } from "@lore/shared";
import type { CheckView } from "@/lib/creators/data";
import { cn } from "@/lib/utils";
import { CheckBadge } from "./status-badge";

const LEVEL_TONE = { error: "text-destructive", warn: "text-foreground", info: "text-muted-foreground" } as const;
const LEVEL_MARK = { error: "Error", warn: "Warning", info: "Note" } as const;

/** The automatic checks of one submission, each with what it found. Used by the creator and by the reviewer. */
export function CheckList({ checks }: { checks: CheckView[] }) {
  if (!checks.length) return <p className="text-sm text-muted-foreground">No results yet.</p>;
  return (
    <ul className="divide-y-2 divide-border rounded-md border-2 border-border">
      {checks.map((c) => (
        <li key={c.name} className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold">{CHECK_LABELS[c.name]}</p>
            <CheckBadge status={c.status} />
          </div>
          {c.summary ? <p className="mt-1 text-sm text-muted-foreground">{c.summary}</p> : null}
          {c.findings.length ? (
            <ul className="mt-3 space-y-1 text-sm">
              {c.findings.map((f, i) => (
                <li key={i} className={cn(LEVEL_TONE[f.level])}>
                  <span className="font-semibold">{LEVEL_MARK[f.level]}: </span>
                  {f.message}
                  {f.where ? <span className="text-muted-foreground"> ({f.where})</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
