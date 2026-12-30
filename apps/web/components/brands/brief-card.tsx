"use client";

import { useId, useState, type ReactNode } from "react";

/** Press feedback on our own small buttons: a quick, slight shrink (no motion for keyboard users' focus ring). */
export const PRESS =
  "transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

type Props = {
  title: string;
  /** Why this part matters, shown while editing. */
  hint?: string;
  /** True when the text is empty: the card asks for it instead of showing nothing. */
  missing?: boolean;
  /** How the part reads, for checking at a glance. */
  view: ReactNode;
  /** Sits beside "Change", such as the icon that writes this part again. */
  action?: ReactNode;
  /** The fields, shown after "Change". */
  edit: (ids: { first: string }) => ReactNode;
};

/**
 * One part of the brief, shown as plain reading text first. Most founders only need to read and nod, so the fields stay
 * hidden until they choose "Change".
 */
export function BriefCard({ title, hint, missing, view, action, edit }: Props) {
  const [editing, setEditing] = useState(Boolean(missing));
  const first = useId();
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="rounded-2xl border border-border bg-canvas-card shadow-subtle px-5 py-4 sm:px-6 sm:py-5">
      <div className="flex items-center justify-between gap-4">
        <h3 id={headingId} className="text-sm font-semibold text-ink-secondary">
          {title}
        </h3>
        <div className="-mr-2 flex items-center">
          {action}
          <button
            type="button"
            aria-expanded={editing}
            onClick={() => setEditing((e) => !e)}
            className={`inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold text-accent underline-offset-4 hover:underline ${PRESS} ${FOCUS}`}
          >
            {editing ? "Done" : "Change"}
          </button>
        </div>
      </div>
      {editing ? (
        <div className="mt-2 space-y-2">
          {edit({ first })}
          {hint ? <p className="text-sm text-ink-secondary">{hint}</p> : null}
        </div>
      ) : missing ? (
        <p className="mt-1 text-risk-caution">Missing. Choose Change and write it in a sentence.</p>
      ) : (
        <div className="mt-1 max-w-[65ch] font-serif text-xl leading-snug">{view}</div>
      )}
    </section>
  );
}
