"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { CONTENT_KIND_LABELS, findAvoidedWords, HOOK_LETTERS, type HookLetter, type ScriptLine } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { approveQueueItem, rewriteQueueItem } from "@/app/app/(shell)/brands/[id]/queue/actions";
import { setSkipped } from "@/app/app/(shell)/brands/[id]/calendar/actions";
import type { QueueEntry } from "@/lib/brands/data";
import { RunButton } from "./run-button";
import { day } from "./format";

type Props = { entry: QueueEntry; avoid: string[]; timeZone: string };

/** One video waiting for approval: the script, the five hooks, the caption. Edit, then approve. */
export function ReviewCard({ entry, avoid, timeZone }: Props) {
  const { item } = entry;
  const router = useRouter();
  const [lines, setLines] = useState<ScriptLine[]>(entry.lines);
  const [letter, setLetter] = useState<HookLetter>(item.chosen_hook ?? entry.hooks[0]?.letter ?? "A");
  const [hooks, setHooks] = useState(entry.hooks);
  const [caption, setCaption] = useState(item.caption);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const hook = hooks.find((h) => h.letter === letter);
  const sourceOf = (l: ScriptLine) => l.source_url;
  // The same check the server makes when you approve, shown while you type.
  const problems = useMemo(
    () => [
      ...lines.flatMap((l, i) => findAvoidedWords(l.line, avoid).map((w) => `Line ${i + 1} uses “${w}”.`)),
      ...findAvoidedWords(`${hook?.spoken ?? ""} ${hook?.on_screen ?? ""}`, avoid).map((w) => `The hook uses “${w}”.`),
      ...findAvoidedWords(caption, avoid).map((w) => `The caption uses “${w}”.`),
    ],
    [lines, hook, caption, avoid],
  );

  const approve = () =>
    start(async () => {
      setError(null);
      const r = await approveQueueItem(item.brand_id, item.id, {
        lines,
        hook: hook ? { letter, spoken: hook.spoken, on_screen: hook.on_screen } : undefined,
        caption,
      });
      if (r.ok) router.refresh();
      else setError(r.error);
    });

  return (
    <article className="grid gap-6 rounded-3xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-6 lg:grid-cols-[200px_1fr] lg:gap-8">
      <HookPreview onScreen={hook?.on_screen ?? ""} spoken={hook?.spoken ?? ""} kind={CONTENT_KIND_LABELS[item.kind]} />
      <div className="min-w-0 space-y-6">
      <header>
        <p className="text-[13px] text-ink-muted">
          {day(item.scheduled_for, timeZone)} · {CONTENT_KIND_LABELS[item.kind]}
        </p>
        <h3 className="mt-1 font-serif text-2xl leading-snug tracking-[-0.01em] text-navy-950">{item.title}</h3>
      </header>

      <section aria-label="Script" className="space-y-2">
        <h4 className="text-[13px] font-semibold text-ink">Script</h4>
        {lines.map((l, i) => (
          <div key={i} className="space-y-1">
            <Textarea
              aria-label={`Line ${i + 1}`}
              value={l.line}
              rows={2}
              onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, line: e.target.value } : x)))}
            />
            {sourceOf(l) ? (
              <a href={sourceOf(l)} target="_blank" rel="noreferrer" className="text-xs text-ink-secondary underline">
                Source
              </a>
            ) : null}
          </div>
        ))}
      </section>

      <section aria-label="Hook" className="space-y-2">
        <h4 className="text-[13px] font-semibold text-ink">Hook: the first words, said on the first frame</h4>
        <div role="radiogroup" aria-label="Choose a hook" className="space-y-2">
          {HOOK_LETTERS.map((l) => {
            const h = hooks.find((x) => x.letter === l);
            if (!h) return null;
            return (
              <label key={l} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border bg-canvas-card p-3 transition-colors hover:border-border-strong has-[:checked]:border-accent has-[:checked]:bg-accent-subtle has-[:checked]:ring-1 has-[:checked]:ring-accent">
                <input type="radio" name={`hook-${item.id}`} className="mt-1 accent-[rgb(47_91_255)]" checked={letter === l} onChange={() => setLetter(l)} />
                <span className="text-sm">
                  <span className="font-semibold text-accent">{l}</span> {h.spoken}
                  <span className="block text-ink-secondary">On screen: {h.on_screen}</span>
                </span>
              </label>
            );
          })}
        </div>
        {hook ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <Input aria-label="Hook, spoken" value={hook.spoken} onChange={(e) => setHooks(hooks.map((h) => (h.letter === letter ? { ...h, spoken: e.target.value } : h)))} />
            <Input aria-label="Hook, on screen" value={hook.on_screen} onChange={(e) => setHooks(hooks.map((h) => (h.letter === letter ? { ...h, on_screen: e.target.value } : h)))} />
          </div>
        ) : null}
      </section>

      <section aria-label="Caption" className="space-y-2">
        <h4 className="text-[13px] font-semibold text-ink">Caption</h4>
        <Textarea aria-label="Caption" value={caption} rows={3} maxLength={2200} onChange={(e) => setCaption(e.target.value)} />
      </section>

      {problems.length ? (
        <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-risk-caution">
          {problems.map((p) => (
            <li key={p}>{p} This brand never says it. Change it to approve.</li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-risk-caution">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="default" disabled={pending || problems.length > 0} onClick={approve}>
          {pending ? "Approving…" : "Approve"}
        </Button>
        <RunButton action={rewriteQueueItem.bind(null, item.brand_id, item.id)} variant="outline" confirm="Write this video again from scratch? Your edits to this one are not kept.">
          Write it again
        </RunButton>
        <RunButton action={setSkipped.bind(null, item.brand_id, item.id, true)} variant="ghost">
          Drop
        </RunButton>
      </div>
      </div>
    </article>
  );
}

/** The chosen hook as it will open the video: the words on the first frame, over the style's dark ground. */
function HookPreview({ onScreen, spoken, kind }: { onScreen: string; spoken: string; kind: string }) {
  return (
    <figure className="mx-auto w-full max-w-[200px] lg:sticky lg:top-24 lg:self-start">
      <div className="relative aspect-[9/16] overflow-hidden rounded-[22px] bg-[radial-gradient(120%_80%_at_30%_10%,rgb(47_91_255/0.45),transparent_60%),linear-gradient(180deg,rgb(14_22_38),rgb(6_10_20))] p-4 shadow-elevated ring-1 ring-black/10">
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/80 backdrop-blur">{kind}</span>
        <p className="absolute inset-x-4 top-1/3 font-serif text-[22px] leading-[1.1] tracking-[-0.01em] text-white [text-wrap:balance]">{onScreen || "Pick a hook"}</p>
        <div className="absolute inset-x-4 bottom-4 h-1 overflow-hidden rounded-full bg-white/15">
          <span className="block h-full w-1/5 rounded-full bg-white/80" />
        </div>
      </div>
      {spoken ? <figcaption className="mt-3 text-center text-[12px] leading-snug text-ink-muted">Said: “{spoken}”</figcaption> : null}
    </figure>
  );
}
