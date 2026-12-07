"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/action-helpers";
import { FormError } from "./form-bits";

export type Decision = { value: string; label: string; variant?: "default" | "outline" | "brand"; needsNote?: boolean };

/**
 * A note box and one button per decision. `decide` is a server action that checks the caller is a reviewer.
 * Decisions with `needsNote` ask for the note before sending.
 */
export function DecisionForm({
  decisions,
  decide,
  noteLabel = "Note to the creator",
}: {
  decisions: Decision[];
  decide: (decision: string, note: string) => Promise<ActionResult>;
  noteLabel?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  function send(d: Decision) {
    if (d.needsNote && note.trim().length < 5) return setError("Write a short note first.");
    setError(null);
    start(async () => {
      const res = await decide(d.value, note);
      if (res.ok) router.refresh();
      else setError(res.error);
    });
  }

  return (
    <div className="space-y-3">
      <label className="block text-sm font-semibold">
        {noteLabel}
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} className="mt-2 min-h-20 font-normal" />
      </label>
      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        {decisions.map((d) => (
          <Button key={d.value} type="button" size="sm" variant={d.variant ?? "outline"} disabled={pending} onClick={() => send(d)}>
            {d.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
