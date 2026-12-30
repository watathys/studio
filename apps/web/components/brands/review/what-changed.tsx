import type { WhatChanged } from "@lore/shared";

/** What was done with the last round of notes, and which of them could not be done. */
export function WhatChangedNote({ changes }: { changes: WhatChanged }) {
  return (
    <section aria-label="What changed" className="space-y-3">
      <div>
        <h3 className="text-[15px] font-semibold text-ink">What changed</h3>
        <p className="mt-1 text-[15px] leading-relaxed text-ink-secondary">{changes.summary}</p>
      </div>
      {changes.items.length ? (
        <ul className="list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-ink-secondary marker:text-ink-faint">
          {changes.items.map((c) => (
            <li key={c.text}>{c.text}</li>
          ))}
        </ul>
      ) : null}
      {changes.skipped.length ? (
        <div className="rounded-xl bg-risk-review-bg p-4 text-sm text-ink">
          <p className="font-semibold">{changes.skipped.length === 1 ? "One note could not be done" : `${changes.skipped.length} notes could not be done`}</p>
          <ul className="mt-2 space-y-2">
            {changes.skipped.map((s) => (
              <li key={s.note_id}>
                “{s.note}” <span className="text-ink-secondary">{s.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
