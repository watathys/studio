"use client";

import { RefreshCw } from "lucide-react";
import type { BriefPart } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { PRESS } from "./brief-card";

/** Writing one part of the draft again, and going back when the first one was better. */
export type Refresher = {
  onRefresh: (part: BriefPart) => void;
  onUndo: (part: BriefPart) => void;
  /** The part being written again now. */
  working: BriefPart | null;
  /** The part that was just written again. */
  fresh: BriefPart | null;
  isBusy: boolean;
};

type Props = { part: BriefPart; /** The part's title on the page. */ title: string; refresher: Refresher };

/** A small icon beside a part of the brief: "I don't like this one, show me another". */
export function RefreshPart({ part, title, refresher }: Props) {
  const { onRefresh, onUndo, working, fresh, isBusy } = refresher;
  const isWorking = working === part;
  const label = `Try another version of “${title}”`;
  return (
    <span className="inline-flex items-center">
      <Button type="button" variant="ghost" size="icon" aria-label={label} title="Try another version" disabled={isBusy} onClick={() => onRefresh(part)} className={PRESS}>
        <RefreshCw aria-hidden className={isWorking ? "animate-spin motion-reduce:animate-none" : undefined} />
      </Button>
      <span aria-live="polite" className="text-sm text-ink-secondary">
        {isWorking ? "Writing…" : null}
        {fresh === part && !isWorking ? (
          <button
            type="button"
            aria-label={`Go back to the version of “${title}” from before`}
            disabled={isBusy}
            onClick={() => onUndo(part)}
            className={`inline-flex min-h-11 items-center rounded-md px-2 font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50 ${PRESS}`}
          >
            Undo
          </button>
        ) : null}
      </span>
    </span>
  );
}
