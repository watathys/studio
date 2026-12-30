"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { MAX_RESULTS_FILE_BYTES, type ResultsFile } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-helpers";
import { countOf } from "./format";

type Props = {
  save: (file: ResultsFile) => Promise<ActionResult>;
  /** The file given last time. The team keeps using it. */
  last: { channel: string; count: number } | null;
};

/** Lets the team learn from videos posted somewhere else, for a brand that has none of its own yet. */
export function ResultsFileForm({ save, last }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [channel, setChannel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [fileId, channelId, hintId] = [useId(), useId(), useId()];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!file) return setError("Choose a file first.");
    if (file.size > MAX_RESULTS_FILE_BYTES) return setError("That file is too big. Keep the newest 200 videos and save it as CSV.");
    start(async () => {
      try {
        const r = await save({ csv: await file.text(), channel });
        if (!r.ok) return setError(r.error);
        setOpen(false);
        router.refresh();
      } catch {
        setError("We could not send that. Check your connection and try again.");
      }
    });
  };

  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-accent">
        {last ? `The writer is learning from ${countOf(last.count, "earlier video")} (${last.channel}). Use another file` : "Let the writer learn from videos you already posted"}
      </summary>
      <form onSubmit={submit} className="mt-2 max-w-xl space-y-4 rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle">
        <div className="space-y-2">
          <Label htmlFor={fileId}>Results of earlier videos</Label>
          <Input id={fileId} type="file" accept=".csv,.tsv,.txt,text/csv" aria-describedby={hintId} onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="h-auto py-2.5" />
          <p id={hintId} className="text-sm text-ink-secondary">
            A CSV file with a Title and a Views column. Shares, skip rate and captions help too. Once this brand has posts of its own, the team learns from those.
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor={channelId}>Whose videos are these?</Label>
          <Input id={channelId} value={channel} onChange={(e) => setChannel(e.target.value)} required maxLength={400} placeholder="My own comedy channel, not this brand's" />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save these results"}
        </Button>
        {error ? (
          <p role="alert" className="text-sm text-risk-caution">
            {error}
          </p>
        ) : null}
      </form>
    </details>
  );
}
