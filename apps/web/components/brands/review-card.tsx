"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import type { VoiceListing } from "@lore/ai";
import { CONTENT_KIND_LABELS, findAvoidedWords, scriptFromText, scriptToText, type HookLetter } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { approveQueueItem, rewriteQueueItem } from "@/app/app/(shell)/brands/[id]/queue/actions";
import { setSkipped } from "@/app/app/(shell)/brands/[id]/calendar/actions";
import type { QueueEntry } from "@/lib/brands/data";
import { HookPicker, draftsFrom, type HookDraft } from "./hook-picker";
import { RunButton } from "./run-button";
import { StylePicker, VoicePicker, type StyleChoice, type VoiceChoice } from "./video-look";
import { day } from "./format";

const MAX_LINES = 80;

export type ReviewChoices = {
  styles: readonly StyleChoice[];
  brandStyleId: string | null;
  /** Used when a video has no recommendation for its style. */
  fallbackVoice: VoiceChoice;
  /** "Your brand's voice" or "Recommended". */
  fallbackLabel: string;
  savedVoiceIds: readonly string[];
};

type Props = {
  entry: QueueEntry;
  avoid: string[];
  timeZone: string;
  choices: ReviewChoices;
  /** The voice this video gets unless another is picked, by style id (the recommendation looks at the style). */
  fallbackVoices: Readonly<Record<string, VoiceChoice>>;
  /** True for the tab on screen: only its style clips play. */
  active: boolean;
};

/**
 * One video waiting for approval. The first box holds what is said: the hooks, the script in one box, the caption and
 * the voice. The box under it shows every style as a clip to pick from. Edit any of it, then approve.
 */
export function ReviewCard({ entry, avoid, timeZone, choices, fallbackVoices, active }: Props) {
  const { item } = entry;
  const router = useRouter();
  const [letter, setLetter] = useState<HookLetter>(item.chosen_hook ?? entry.hooks[0]?.letter ?? "A");
  const [drafts, setDrafts] = useState(() => draftsFrom(entry.hooks));
  const [script, setScript] = useState(() => scriptToText(entry.lines));
  const [caption, setCaption] = useState(item.caption);
  const [styleId, setStyleId] = useState<string | null>(entry.styleId ?? choices.brandStyleId);
  const [choosingVoice, setChoosingVoice] = useState(false);
  const [voice, setVoice] = useState<VoiceListing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const hook = drafts[letter];
  const onScreen = hook?.showText ? hook.onScreen.trim() : "";
  const lines = useMemo(() => scriptFromText(script, entry.lines), [script, entry.lines]);
  const sources = useMemo(() => [...new Set(entry.lines.flatMap((l) => (l.source_url ? [l.source_url] : [])))], [entry.lines]);
  const fallback = (styleId && fallbackVoices[styleId]) || choices.fallbackVoice;

  // The same checks the server makes when you approve, shown while you type.
  const problems = useMemo(
    () => [
      ...(lines.length ? [] : ["The script is empty."]),
      ...(lines.length > MAX_LINES ? [`The script has ${lines.length} lines; keep it under ${MAX_LINES}.`] : []),
      ...(hook && !hook.spoken.trim() ? ["The hook needs words."] : []),
      ...(choosingVoice && !voice ? ["Pick a voice from the library, or go back to the recommended one."] : []),
      ...lines.flatMap((l, i) => findAvoidedWords(l.line, avoid).map((w) => `Line ${i + 1} uses “${w}”, which this brand never says.`)),
      ...findAvoidedWords(`${hook?.spoken ?? ""} ${onScreen}`, avoid).map((w) => `The hook uses “${w}”, which this brand never says.`),
      ...findAvoidedWords(caption, avoid).map((w) => `The caption uses “${w}”, which this brand never says.`),
    ],
    [lines, hook, onScreen, caption, avoid, choosingVoice, voice],
  );

  const setDraft = (l: HookLetter, patch: Partial<HookDraft>) => setDrafts((d) => ({ ...d, [l]: { ...d[l]!, ...patch } }));

  const approve = () =>
    start(async () => {
      setError(null);
      const r = await approveQueueItem(item.brand_id, item.id, {
        lines,
        hook: hook ? { letter, spoken: hook.spoken.trim(), on_screen: onScreen } : undefined,
        caption,
        style_id: styleId && styleId !== entry.styleId ? styleId : undefined,
        voice: choosingVoice && voice ? { id: voice.id, publicOwnerId: voice.publicOwnerId ?? null, name: voice.name } : undefined,
      });
      if (r.ok) router.refresh();
      else setError(r.error);
    });

  return (
    <div className="space-y-6">
      <article className="grid gap-6 rounded-3xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-6 lg:grid-cols-[200px_1fr] lg:gap-8">
      <HookPreview onScreen={onScreen} spoken={hook?.spoken ?? ""} kind={CONTENT_KIND_LABELS[item.kind]} />
      <div className="min-w-0 space-y-7">
        <header>
          <p className="text-[13px] text-ink-muted">
            {day(item.scheduled_for, timeZone)} · {CONTENT_KIND_LABELS[item.kind]}
          </p>
          <h3 className="mt-1 font-serif text-2xl leading-snug tracking-[-0.01em] text-navy-950">{item.title}</h3>
        </header>

        <Part title="Hook" hint="The first words, said on the first frame. Pick one and change it if you like.">
          <HookPicker name={`hook-${item.id}`} hooks={entry.hooks} drafts={drafts} letter={letter} onLetter={setLetter} onDraft={setDraft} />
        </Part>

        <Part title="Script" hint="One sentence per line. The hook is said first, then this.">
          <Textarea aria-label="Script" value={script} rows={Math.min(Math.max(entry.lines.length + 2, 8), 24)} onChange={(e) => setScript(e.target.value)} className="max-h-[70vh] leading-relaxed [field-sizing:content]" />
          {sources.length ? (
            <p className="text-xs text-ink-secondary">
              Sources:{" "}
              {sources.map((url, i) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="mr-2 underline">
                  {i + 1}
                </a>
              ))}
            </p>
          ) : null}
        </Part>

        <Part title="Caption">
          <Textarea aria-label="Caption" value={caption} rows={3} maxLength={2200} onChange={(e) => setCaption(e.target.value)} />
        </Part>

        <Part title="Voice">
          <VoicePicker
            name={`voice-${item.id}`}
            fallback={fallback}
            fallbackLabel={choices.fallbackLabel}
            custom={voice}
            choosing={choosingVoice}
            onChoosing={setChoosingVoice}
            onPick={setVoice}
            savedVoiceIds={choices.savedVoiceIds}
          />
        </Part>

      </div>
      </article>

      <section aria-labelledby={`style-${item.id}-title`} className="rounded-3xl border border-border bg-canvas-card p-5 shadow-subtle sm:p-6">
        <div className="mb-4">
          <h4 id={`style-${item.id}-title`} className="text-[15px] font-semibold text-ink">
            Style
          </h4>
          <p className="text-[13px] text-ink-muted">How this video looks. Each video can have its own.</p>
        </div>
        <StylePicker name={`style-${item.id}`} styles={choices.styles} value={styleId} brandStyleId={choices.brandStyleId} onChange={setStyleId} playing={active} />
      </section>

      {problems.length ? (
        <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-risk-caution">
          {problems.map((p) => (
            <li key={p}>{p}</li>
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
  );
}

function Part({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="space-y-2">
      <div>
        <h4 className="text-[13px] font-semibold text-ink">{title}</h4>
        {hint ? <p className="text-[13px] text-ink-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** The chosen hook as it will open the video: the words on the first frame, over the style's dark ground. */
function HookPreview({ onScreen, spoken, kind }: { onScreen: string; spoken: string; kind: string }) {
  return (
    <figure className="mx-auto w-full max-w-[150px] sm:max-w-[200px] lg:sticky lg:top-24 lg:self-start">
      <div className="relative aspect-[9/16] overflow-hidden rounded-[22px] bg-[radial-gradient(120%_80%_at_30%_10%,rgb(47_91_255/0.45),transparent_60%),linear-gradient(180deg,rgb(14_22_38),rgb(6_10_20))] p-4 shadow-elevated ring-1 ring-black/10">
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/80 backdrop-blur">{kind}</span>
        {onScreen ? (
          <p className="absolute inset-x-4 top-1/3 font-serif text-[22px] leading-[1.1] tracking-[-0.01em] text-white [text-wrap:balance]">{onScreen}</p>
        ) : (
          <p className="absolute inset-x-4 top-1/3 text-[12px] leading-snug text-white/50">No text on screen. The picture and the voice open the video.</p>
        )}
        <div className="absolute inset-x-4 bottom-4 h-1 overflow-hidden rounded-full bg-white/15">
          <span className="block h-full w-1/5 rounded-full bg-white/80" />
        </div>
      </div>
      {spoken ? <figcaption className="mt-3 text-center text-[12px] leading-snug text-ink-muted">Said: “{spoken}”</figcaption> : null}
    </figure>
  );
}
