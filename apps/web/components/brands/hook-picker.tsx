"use client";

import { HOOK_LETTERS, type Hook, type HookLetter } from "@lore/shared";
import { cn } from "@/lib/utils";

/** One hook as the founder is shaping it. On-screen text is off until they turn it on. */
export type HookDraft = { spoken: string; showText: boolean; onScreen: string };

export const draftsFrom = (hooks: readonly Hook[]): Partial<Record<HookLetter, HookDraft>> =>
  Object.fromEntries(hooks.map((h) => [h.letter, { spoken: h.spoken, showText: false, onScreen: "" }]));

type Props = {
  name: string;
  hooks: readonly Hook[];
  drafts: Partial<Record<HookLetter, HookDraft>>;
  letter: HookLetter;
  onLetter: (letter: HookLetter) => void;
  onDraft: (letter: HookLetter, patch: Partial<HookDraft>) => void;
};

/**
 * The opening lines to pick from, up to five. Each line is its own text: click into it to change the words in place (that
 * also picks it). The picked one can put text on screen over the first frame, off by default; the hook's own
 * suggestion is the hint.
 */
export function HookPicker({ name, hooks, drafts, letter, onLetter, onDraft }: Props) {
  return (
    <div role="radiogroup" aria-label="Choose a hook" className="space-y-2">
      {HOOK_LETTERS.map((l) => {
        const hook = hooks.find((h) => h.letter === l);
        const draft = drafts[l];
        if (!hook || !draft) return null;
        const picked = letter === l;
        const textId = `${name}-${l}-text`;
        return (
          <div
            key={l}
            className={cn(
              "rounded-xl border p-3 transition-colors",
              picked ? "border-accent bg-accent-subtle ring-1 ring-accent" : "border-border bg-canvas-card hover:border-border-strong",
            )}
          >
            <div className="flex items-start gap-3">
              <input type="radio" name={name} aria-label={`Use hook ${l}`} className="mt-1 accent-[rgb(47_91_255)]" checked={picked} onChange={() => onLetter(l)} />
              <span className="mt-px text-sm font-semibold text-accent" aria-hidden>
                {l}
              </span>
              <textarea
                aria-label={`Hook ${l}`}
                value={draft.spoken}
                rows={1}
                maxLength={400}
                onFocus={() => onLetter(l)}
                onChange={(e) => onDraft(l, { spoken: e.target.value.replace(/\n/g, " ") })}
                className="min-w-0 flex-1 resize-none rounded-sm bg-transparent text-sm leading-snug text-ink outline-none [field-sizing:content] focus-visible:underline focus-visible:decoration-accent/40 focus-visible:underline-offset-4"
              />
            </div>
            {picked ? (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 pl-[3.25rem] text-[13px]">
                <label className="flex cursor-pointer items-center gap-2 text-ink-secondary">
                  <input type="checkbox" className="accent-[rgb(47_91_255)]" checked={draft.showText} onChange={(e) => onDraft(l, { showText: e.target.checked })} />
                  On-screen text
                </label>
                {draft.showText ? (
                  <input
                    id={textId}
                    aria-label={`Text on screen for hook ${l}`}
                    value={draft.onScreen}
                    maxLength={200}
                    placeholder={hook.on_screen || "A few words"}
                    onChange={(e) => onDraft(l, { onScreen: e.target.value })}
                    autoFocus
                    className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-canvas-card px-2.5 text-[13px] text-ink outline-none focus-visible:border-accent focus-visible:ring-1 focus-visible:ring-accent"
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
