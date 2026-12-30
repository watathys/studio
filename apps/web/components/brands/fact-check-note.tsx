"use client";

import type { Review } from "@lore/brand";
import type { TextChange } from "@lore/ai";
import { Button } from "@/components/ui/button";

type Props = {
  review: Review;
  /** The texts of the script as it is now, to see whose words are in it. */
  texts: readonly string[];
  onSwap: (item: TextChange["item"], from: string, to: string) => void;
};

/** What the fact check changed, for the founder to look at before the video is made. They always have the last word. */
export function FactCheckNote({ review, texts, onSwap }: Props) {
  const { changes, warning } = review;
  return (
    <div role="status" className="mb-3 max-h-[45vh] space-y-3 overflow-y-auto rounded-xl bg-accent-subtle p-4 text-sm text-ink">
      {changes.length > 0 ? (
        <p className="font-semibold">
          We checked the facts and fixed {changes.length === 1 ? "one thing" : `${changes.length} things`}. Have a look, then press Generate video again.
        </p>
      ) : (
        <p className="font-semibold">We checked the facts. Read this before you make the video.</p>
      )}
      {warning ? <p>{warning}</p> : null}
      {changes.length > 0 ? (
        <ul className="space-y-3">
          {changes.map((c) => (
            <Change key={c.item} change={c} texts={texts} onSwap={onSwap} />
          ))}
        </ul>
      ) : null}
      {warning && changes.length === 0 ? <p className="text-ink-secondary">Change the script, or press Generate video again to make it as it is.</p> : null}
    </div>
  );
}

function Change({ change: { item, before, after, why }, texts, onSwap }: { change: TextChange } & Pick<Props, "texts" | "onSwap">) {
  const isFixed = texts.includes(after.trim());
  const isTheirs = texts.includes(before.trim());
  return (
    <li className="border-t border-border pt-3">
      <p className="font-medium">{item}</p>
      <p className="mt-1 text-ink-secondary">
        <span className="sr-only">Before: </span>
        <del>{before}</del>
      </p>
      <p className="mt-1">
        <span className="sr-only">Now: </span>
        <ins className="no-underline">{after}</ins>
      </p>
      <p className="mt-1 text-ink-secondary">Why: {why}</p>
      {isFixed || isTheirs ? (
        <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => (isFixed ? onSwap(item, after, before) : onSwap(item, before, after))}>
          {isFixed ? "Put mine back" : "Use the fix"}
        </Button>
      ) : null}
    </li>
  );
}
