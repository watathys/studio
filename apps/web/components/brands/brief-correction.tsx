"use client";

import { MAX_CORRECTION_CHARS } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PRESS } from "./brief-card";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  /** The brief is being written again. */
  isFixing: boolean;
  /** Something else is being saved. */
  isBusy: boolean;
  isFixed: boolean;
};

/** One box for whatever is wrong. We rewrite the brief from it, so nobody has to edit it field by field. */
export function BriefCorrection({ value, onChange, onSend, isFixing, isBusy, isFixed }: Props) {
  return (
    <section className="mt-8 rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-6">
      <Label htmlFor="correction" className="text-base font-semibold">
        Did we get anything wrong?
      </Label>
      <p id="correction-hint" className="mt-1 text-sm text-ink-secondary">
        Say it in your own words and we’ll fix the brief.
      </p>
      <Textarea
        id="correction"
        aria-describedby="correction-hint"
        className="mt-3"
        rows={2}
        value={value}
        maxLength={MAX_CORRECTION_CHARS}
        readOnly={isFixing}
        placeholder="It’s mostly for parents, not students."
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" disabled={isFixing || isBusy || !value.trim()} onClick={onSend} className={PRESS}>
          {isFixing ? "Fixing it…" : "Fix it"}
        </Button>
        <span aria-live="polite" className="text-sm text-ink-secondary">
          {isFixing ? "This takes about half a minute." : isFixed ? "Fixed. Have another look above." : ""}
        </span>
      </div>
    </section>
  );
}
