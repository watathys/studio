import type { ReactNode } from "react";
import { PRESS } from "./brief-card";

/** Everything else we noted, folded away: only somebody who goes looking needs it. */
export function BriefNotes({ children }: { children: ReactNode }) {
  return (
    <details className="group mt-8">
      <summary className={`inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md text-sm font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden ${PRESS}`}>
        See everything we noted
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-open:rotate-180 motion-reduce:transition-none">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="mt-4 space-y-3">{children}</div>
    </details>
  );
}
