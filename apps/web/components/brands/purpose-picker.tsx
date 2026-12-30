"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { AUDIENCES, AudienceSchema, IDEAS_PER_BATCH, MAX_NEWS, MIN_NEWS, PURPOSES, type Audience, type IdeasRequest, type Purpose } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/action-helpers";

type Props = {
  save: (request: IdeasRequest) => Promise<ActionResult>;
  onDone?: () => void;
  onCancel?: () => void;
};

/** Asked before any idea is written: who the videos are for, then what they should do. It decides which kinds get made. */
export function PurposePicker({ save, onDone, onCancel }: Props) {
  const router = useRouter();
  const [audience, setAudience] = useState<Audience | null>(null);
  const [purpose, setPurpose] = useState<Purpose | null>(null);
  const [news, setNews] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const newsId = useId();
  const asksNews = purpose !== null && PURPOSES[purpose].asksNews;

  const pickAudience = (next: Audience) => {
    setAudience(next);
    setPurpose(null);
    setError(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!purpose) return setError(audience ? "Pick what the videos should do." : "Pick who the videos are for.");
    if (asksNews && news.trim().length < MIN_NEWS) {
      document.getElementById(newsId)?.focus();
      return setError("Say what is new first, in a sentence or two.");
    }
    start(async () => {
      const result = await save({ purpose, news: asksNews ? news.trim() : "" }).catch((): ActionResult => ({ ok: false, error: "We could not reach the server. Check your connection and try again." }));
      if (!result.ok) return setError(result.error);
      onDone?.();
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-7 rounded-2xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-7">
      <Choices
        legend="Who are these videos for?"
        name="audience"
        value={audience}
        options={AudienceSchema.options.map((id) => ({ id, ...AUDIENCES[id] }))}
        onPick={pickAudience}
      />
      {audience ? (
        <Choices
          key={audience}
          legend="What should the videos do?"
          name="purpose"
          value={purpose}
          options={AUDIENCES[audience].purposes.map((id) => ({ id, ...PURPOSES[id] }))}
          onPick={(p) => (setPurpose(p), setError(null))}
        />
      ) : null}
      {asksNews ? (
        <div className="max-w-2xl space-y-2">
          <Label htmlFor={newsId}>What is new?</Label>
          <Textarea id={newsId} value={news} rows={3} maxLength={MAX_NEWS} onChange={(e) => setNews(e.target.value)} placeholder="You can now share a folder with your whole class. It is out today, for everyone." aria-describedby={`${newsId}-hint`} />
          <p id={`${newsId}-hint`} className="text-sm text-ink-secondary">
            The videos say this about it and nothing else.
          </p>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Starting…" : `Write ${IDEAS_PER_BATCH} ideas`}
        </Button>
        {onCancel ? (
          <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-risk-caution">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}

type ChoicesProps<T extends string> = { legend: string; name: string; value: T | null; options: readonly { id: T; label: string; hint: string }[]; onPick: (id: T) => void };

function Choices<T extends string>({ legend, name, value, options, onPick }: ChoicesProps<T>) {
  return (
    <fieldset>
      <legend className="text-[17px] font-semibold text-ink">{legend}</legend>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.id}
            className="flex min-h-11 cursor-pointer flex-col rounded-xl border border-border bg-canvas-card p-4 transition-colors hover:border-border-strong has-[:checked]:border-accent has-[:checked]:bg-accent-subtle has-[:checked]:ring-1 has-[:checked]:ring-accent has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
          >
            <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onPick(o.id)} className="sr-only" />
            <span className="font-semibold text-ink">{o.label}</span>
            <span className="mt-0.5 text-sm leading-relaxed text-ink-secondary">{o.hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
