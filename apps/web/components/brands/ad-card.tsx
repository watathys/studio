"use client";

import { useId, useState, useTransition } from "react";
import { AD_ANGLE_MAX, scriptFromText, scriptToText, videoLabel } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { dropScript, generateOne } from "@/app/app/(shell)/brands/[id]/generate/actions";
import type { ScriptEntry } from "@/lib/brands/scripts";
import { RunButton } from "./run-button";
import { useKept } from "./use-kept";

type Props = { entry: ScriptEntry; onGenerated: () => void };

/** One spec ad before it is made. There is no script to read: they say what it should cover, and the rest is designed for them. */
export function AdCard({ entry: { item, lines }, onGenerated }: Props) {
  const id = useId();
  const [angle, setAngle, forgetAngle] = useKept(`ad-${item.id}-${item.updated_at}`, scriptToText(lines));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const generate = () =>
    start(async () => {
      setError(null);
      const r = await generateOne(item.brand_id, item.id, { lines: scriptFromText(angle, []) });
      if (!r.ok) return setError(r.error);
      forgetAngle();
      onGenerated();
    });

  return (
    <article aria-labelledby={`${id}-title`} className="space-y-6">
      <header>
        <p className="text-[13px] text-ink-muted">{videoLabel(item)}</p>
        <h2 id={`${id}-title`} className="mt-1 font-serif text-[28px] leading-tight tracking-[-0.01em] text-navy-950 [text-wrap:balance]">
          {item.title}
        </h2>
      </header>

      <div className="space-y-3">
        <div>
          <label htmlFor={`${id}-angle`} className="text-[15px] font-semibold text-ink">
            What this ad should cover
          </label>
          <p id={`${id}-hint`} className="max-w-[65ch] text-[13px] text-ink-muted">
            Say which trouble it takes away and what is better after. How it looks, how it moves and the few words in it are designed for you.
          </p>
        </div>
        <Textarea id={`${id}-angle`} aria-describedby={`${id}-hint`} value={angle} rows={5} maxLength={AD_ANGLE_MAX} onChange={(e) => setAngle(e.target.value)} className="leading-relaxed [field-sizing:content]" />
      </div>

      <footer>
        {error ? (
          <p role="alert" className="mb-3 text-sm text-risk-caution">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap items-start gap-2">
          <Button type="button" disabled={pending || !angle.trim()} onClick={generate}>
            {pending ? "Starting…" : "Generate video"}
          </Button>
          <RunButton action={dropScript.bind(null, item.brand_id, item.id)} variant="ghost" confirm="Remove this ad?">
            Remove
          </RunButton>
        </div>
      </footer>
    </article>
  );
}
