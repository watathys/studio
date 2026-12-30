"use client";

import { useMemo, useState, useTransition } from "react";
import type { VoiceListing } from "@lore/ai";
import type { Review } from "@lore/brand";
import { videoLabel, scriptFromText, type HookLetter, type ScriptBasis } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { dropScript, generateOne, rewriteScript } from "@/app/app/(shell)/brands/[id]/generate/actions";
import type { ScriptEntry } from "@/lib/brands/scripts";
import { FactCheckNote } from "./fact-check-note";
import { HeadWriterNote } from "./findings-sheet";
import { HookPicker, type HookDraft } from "./hook-picker";
import { RunButton } from "./run-button";
import { ScriptBasisDetails } from "./script-basis";
import { draftOf, swapText, textsOf, versionsOf, type VersionDraft } from "./script-draft";
import { useKept } from "./use-kept";
import { VersionPicker } from "./version-picker";
import { StylePicker, VoicePicker, type StyleChoice, type VoiceChoice } from "./video-look";

const MAX_LINES = 80;
/** As many texts as the server takes. */
const MAX_SEEN = 300;

export type ScriptChoices = {
  styles: readonly StyleChoice[];
  /** The style of the last video they generated: picked until they pick another. */
  lastStyleId: string | null;
  /** Used when a video has no recommendation for its style. */
  fallbackVoice: VoiceChoice;
  /** "Your brand's voice" or "Recommended". */
  fallbackLabel: string;
  savedVoiceIds: readonly string[];
};

type Props = {
  entry: ScriptEntry;
  /** What the script is based on. Null for scripts from before that was kept. */
  basis: ScriptBasis | null;
  choices: ScriptChoices;
  /** The voice this video gets unless another is picked, by style id (the recommendation looks at the style). */
  fallbackVoices: Readonly<Record<string, VoiceChoice>>;
  /** True for the script on screen: only its style clips play. */
  active: boolean;
  onGenerated: () => void;
};

/**
 * One script to read before its video is made: what is said (the hook, the script, the voice) and how it
 * looks. Everything can be changed here.
 */
export function ScriptCard({ entry, basis, choices, fallbackVoices, active, onGenerated }: Props) {
  const { item } = entry;
  const versions = useMemo(() => versionsOf(entry, basis), [entry, basis]);
  // Leaving the page, which generating another video does, keeps the edits made here. A script written again starts fresh.
  const kept = `script-${item.id}-${item.updated_at}`;
  const [picked, setPicked, forgetPicked] = useKept(`${kept}-version`, 0);
  const [versionDrafts, setVersionDrafts, forgetDrafts] = useKept<Readonly<Record<number, VersionDraft>>>(`${kept}-drafts`, {});
  const at = picked < versions.length ? picked : 0;
  const version = versions[at]!;
  const draft = versionDrafts[at] ?? draftOf(version, at === 0 ? item.chosen_hook : null);
  const { letter, hooks: drafts, script } = draft;
  const [keptStyle, setStyleId, forgetStyle] = useKept<string | null>(`${kept}-style`, entry.styleId ?? choices.lastStyleId);
  // A style from before can be gone from the list: then the first one on offer is picked, never one nobody can see.
  const styleId = choices.styles.find((s) => s.id === keptStyle)?.id ?? choices.styles[0]?.id ?? null;
  const [choosingVoice, setChoosingVoice] = useState(false);
  const [voice, setVoice] = useState<VoiceListing | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** What the fact check found in one version, and every text they have seen since: those are not checked again. */
  const [review, setReview] = useState<(Review & { at: number }) | null>(null);
  const [seen, setSeen, forgetSeen] = useKept<readonly string[]>(`${kept}-seen`, []);
  const [pending, start] = useTransition();

  const hook = drafts[letter];
  const onScreen = hook?.showText ? hook.onScreen.trim() : "";
  const lines = useMemo(() => scriptFromText(script, version.lines), [script, version.lines]);
  const sources = useMemo(() => [...new Set(version.lines.flatMap((l) => (l.source_url ? [l.source_url] : [])))], [version.lines]);
  const fallback = (styleId && fallbackVoices[styleId]) || choices.fallbackVoice;

  // The same checks the server makes, shown while you type.
  const problems = useMemo(
    () => [
      ...(lines.length ? [] : ["The script is empty."]),
      ...(lines.length > MAX_LINES ? [`The script has ${lines.length} lines; keep it under ${MAX_LINES}.`] : []),
      ...(hook && !hook.spoken.trim() ? ["The hook needs words."] : []),
      ...(choosingVoice && !voice ? ["Pick a voice from the library, or go back to the recommended one."] : []),
    ],
    [lines, hook, choosingVoice, voice],
  );

  const change = (patch: (d: VersionDraft) => Partial<VersionDraft>) =>
    setVersionDrafts((all) => {
      const now = all[at] ?? draftOf(version, at === 0 ? item.chosen_hook : null);
      return { ...all, [at]: { ...now, ...patch(now) } };
    });
  const setDraft = (l: HookLetter, patch: Partial<HookDraft>) => change((d) => ({ hooks: { ...d.hooks, [l]: { ...d.hooks[l]!, ...patch } } }));

  const showReview = (found: Review) => {
    setReview({ ...found, at });
    setSeen((all) => [...new Set([...all, ...textsOf(draft), ...found.changes.flatMap((c) => [c.before.trim(), c.after.trim()])])].slice(-MAX_SEEN));
    change((d) => found.changes.reduce((now, c) => swapText(now, c.item, c.before, c.after), d));
  };

  const generate = () =>
    start(async () => {
      setError(null);
      const r = await generateOne(item.brand_id, item.id, {
        lines,
        hooks: at === 0 ? undefined : version.hooks,
        hook: hook ? { letter, spoken: hook.spoken.trim(), on_screen: onScreen } : undefined,
        style_id: styleId && styleId !== entry.styleId ? styleId : undefined,
        voice: choosingVoice && voice ? { id: voice.id, publicOwnerId: voice.publicOwnerId ?? null, name: voice.name } : undefined,
        seen: [...seen],
      });
      if (!r.ok) return setError(r.error);
      if (r.review) return showReview(r.review);
      for (const forget of [forgetPicked, forgetDrafts, forgetStyle, forgetSeen]) forget();
      onGenerated();
    });

  return (
    <article aria-labelledby={`script-${item.id}-title`} className="space-y-8">
      <header>
        <p className="text-[13px] text-ink-muted">{videoLabel(item)}</p>
        <h2 id={`script-${item.id}-title`} className="mt-1 font-serif text-[28px] leading-tight tracking-[-0.01em] text-navy-950 [text-wrap:balance]">
          {item.title}
        </h2>
      </header>

      {versions.length > 1 ? (
        <Part title="Version" hint="The same video, told in different ways. Pick the one you like. You can still change every word.">
          <VersionPicker name={`version-${item.id}`} versions={versions} picked={at} onPick={setPicked} />
        </Part>
      ) : null}

      {version.decision ? <HeadWriterNote decision={version.decision} /> : null}

      <Part title="Hook" hint="The first words of the video. Pick one, and change the words if you like.">
        <HookPicker name={`hook-${item.id}`} hooks={version.hooks} drafts={drafts} letter={letter} onLetter={(l) => change(() => ({ letter: l }))} onDraft={setDraft} />
      </Part>

      <Part title="Script" hint="One sentence per line. The hook is said first, then this.">
        <Textarea aria-label="Script" value={script} rows={Math.min(Math.max(version.lines.length + 2, 8), 24)} onChange={(e) => change(() => ({ script: e.target.value }))} className="max-h-[70vh] leading-relaxed [field-sizing:content]" />
        {sources.length ? (
          <p className="text-[13px] text-ink-secondary">
            Sources:{" "}
            {sources.map((url, i) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer" aria-label={`Source ${i + 1}`} className="mr-2 underline">
                {i + 1}
              </a>
            ))}
          </p>
        ) : null}
        {version.legends.length > 0 ? <LegendNote told={version.legends} /> : null}
        {basis && (version.proof.length || basis.sources.length || basis.quotes.length || version.sheet.length) ? <ScriptBasisDetails basis={{ ...basis, proof: version.proof, sheet: version.sheet }} /> : null}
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

      <Part title="Style" hint="How this video looks. Each video can have its own.">
        <StylePicker name={`style-${item.id}`} styles={choices.styles} value={styleId} lastStyleId={choices.lastStyleId} onChange={setStyleId} playing={active} />
      </Part>

      <footer className="z-10 rounded-2xl border border-border bg-canvas-card p-3 shadow-elevated md:sticky md:bottom-4">
        {review?.at === at ? <FactCheckNote review={review} texts={textsOf(draft)} onSwap={(what, from, to) => change((d) => swapText(d, what, from, to))} /> : null}
        {problems.length ? (
          <ul role="alert" className="mb-3 list-disc space-y-1 pl-6 text-sm text-risk-caution">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        ) : null}
        {error ? (
          <p role="alert" className="mb-3 px-1 text-sm text-risk-caution">
            {error}
          </p>
        ) : null}
        {styleId ? null : <p className="mb-3 px-1 text-sm text-ink-secondary">Pick a style above, then generate the video.</p>}
        <div className="flex flex-wrap items-start gap-2">
          <Button type="button" disabled={pending || !styleId || problems.length > 0} onClick={generate}>
            {pending ? "Checking the facts…" : "Generate video"}
          </Button>
          <RunButton action={rewriteScript.bind(null, item.brand_id, item.id)} variant="outline" confirm="Write this script again from scratch? Your edits to it are not kept. It takes about a minute.">
            Write it again
          </RunButton>
          <RunButton action={dropScript.bind(null, item.brand_id, item.id)} variant="ghost" confirm="Remove this video? Its script goes with it.">
            Remove
          </RunButton>
        </div>
      </footer>
    </article>
  );
}

/** For the founder only: the script tells it straight, and they should know it before somebody asks in the comments. */
function LegendNote({ told }: { told: readonly string[] }) {
  return (
    <details className="text-[13px] text-ink-secondary">
      <summary className="cursor-pointer">Told as fact, but the source calls it a legend or one side of the story ({told.length})</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {told.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </details>
  );
}

function Part({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="space-y-3">
      <div>
        <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
        {hint ? <p className="text-[13px] text-ink-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}
