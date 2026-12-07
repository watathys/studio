"use client";

import { HOOK_LETTERS, type HookLetter } from "@lore/shared";
import { cn } from "@/lib/utils";

type Props = {
  current: HookLetter;
  /** Hooks that have a video. */
  available: ReadonlySet<HookLetter>;
  /** Open notes per hook tab. */
  counts: Partial<Record<HookLetter, number>>;
  onPick: (hook: HookLetter) => void;
};

/** The video's hooks (A, B, C...) across the top. A badge shows how many open notes each one has. */
export function HookTabs({ current, available, counts, onPick }: Props) {
  const hooks = HOOK_LETTERS.filter((h) => available.has(h));
  return (
    <div role="tablist" aria-label="Hook" style={{ gridTemplateColumns: `repeat(${Math.max(1, hooks.length)}, minmax(0, 1fr))` }} className="grid gap-1 rounded-full bg-muted p-1">
      {hooks.map((h) => {
        const n = counts[h] ?? 0;
        return (
          <button
            key={h}
            type="button"
            role="tab"
            aria-selected={current === h}
            title={`Hook ${h}`}
            onClick={() => onPick(h)}
            className={cn(
              "relative flex h-10 items-center justify-center gap-1 rounded-full text-sm font-black transition-colors",
              current === h ? "bg-foreground text-background" : "hover:bg-background",
            )}
          >
            {h}
            {n > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-brand px-1 text-xs font-black text-brand-foreground" aria-label={`${n} notes`}>{n}</span>}
          </button>
        );
      })}
    </div>
  );
}
