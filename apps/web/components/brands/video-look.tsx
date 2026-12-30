"use client";

import { useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { VoiceListing } from "@lore/ai";
import { LoopingVideo } from "@/components/looping-video";
import { cn } from "@/lib/utils";
import { VoiceBrowser } from "@/components/voices/voice-browser";

export type StyleChoice = { id: string; name: string; creator: string; preview_url: string | null };
export type VoiceChoice = { id: string; name: string };

type StyleProps = {
  name: string;
  styles: readonly StyleChoice[];
  value: string | null;
  /** The style of the last video they generated. */
  lastStyleId: string | null;
  onChange: (id: string) => void;
  /** Off for videos in other tabs, so only one set of clips plays at a time. */
  playing: boolean;
};

/**
 * Every style as a 9:16 clip of what it looks like, to pick from for this one video. The one used last is picked
 * until the founder picks another.
 */
export function StylePicker({ name, styles, value, lastStyleId, onChange, playing }: StyleProps) {
  if (!styles.length) return <p className="text-sm text-ink-secondary">No styles are available yet.</p>;
  return (
    <fieldset>
      <legend className="sr-only">Style</legend>
      <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-4 lg:grid-cols-5">
        {styles.map((s) => {
          const picked = value === s.id;
          return (
            <label key={s.id} className="group block cursor-pointer">
              <input type="radio" name={name} className="peer sr-only" checked={picked} onChange={() => onChange(s.id)} />
              <span
                className={cn(
                  "relative block aspect-[9/16] overflow-hidden rounded-2xl bg-navy-950 ring-offset-2 ring-offset-canvas-card transition-[box-shadow,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] peer-focus-visible:ring-2 peer-focus-visible:ring-accent motion-safe:group-active:scale-[0.98]",
                  picked ? "ring-[3px] ring-accent" : "ring-1 ring-black/10 group-hover:ring-2 group-hover:ring-border-strong",
                )}
              >
                {playing && s.preview_url ? (
                  <LoopingVideo src={s.preview_url} label={`${s.name} style preview`} />
                ) : (
                  <span className="flex size-full items-center justify-center p-2 text-center text-[11px] text-white/60">{s.preview_url ? s.name : "Preview coming soon"}</span>
                )}
                {picked ? (
                  <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-accent text-white shadow-subtle" aria-hidden>
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                ) : null}
              </span>
              <span className="mt-2 block text-[13px] font-semibold leading-tight text-ink">{s.name}</span>
              <span className="block text-[12px] text-ink-muted">{s.id === lastStyleId ? "Your last pick" : `by ${s.creator}`}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

type VoiceProps = {
  name: string;
  /** What it gets when the founder does not choose: the brand's voice, or the one recommended for this video and style. */
  fallback: VoiceChoice;
  fallbackLabel: string;
  /** The voice the founder picked from the library, if they did. */
  custom: VoiceListing | null;
  choosing: boolean;
  onChoosing: (on: boolean) => void;
  onPick: (voice: VoiceListing) => void;
  savedVoiceIds: readonly string[];
};

/** The recommended voice by default; "Another voice" opens the whole library, which closes again once one is picked. */
export function VoicePicker({ name, fallback, fallbackLabel, custom, choosing, onChoosing, onPick, savedVoiceIds }: VoiceProps) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const libraryId = useId();
  const chooseAnother = () => {
    onChoosing(true);
    setOpen(!custom);
  };
  const pick = (voice: VoiceListing) => {
    onPick(voice);
    setOpen(false);
    // The list was long and is gone now: bring the reader back to the voice they picked.
    toggle.current?.focus();
  };
  const option =
    "flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border bg-canvas-card p-3 text-sm transition-colors hover:border-border-strong has-[:checked]:border-accent has-[:checked]:bg-accent-subtle has-[:checked]:ring-1 has-[:checked]:ring-accent";
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">Voice</legend>
      <label className={option}>
        <input type="radio" name={name} className="mt-1 accent-[rgb(47_91_255)]" checked={!choosing} onChange={() => onChoosing(false)} />
        <span>
          <span className="font-semibold text-ink">{fallbackLabel}</span> <span className="text-ink-secondary">{fallback.name}</span>
        </span>
      </label>
      <label className={option}>
        <input type="radio" name={name} className="mt-1 accent-[rgb(47_91_255)]" checked={choosing} onChange={chooseAnother} />
        <span>
          <span className="font-semibold text-ink">Another voice</span>{" "}
          <span className="text-ink-secondary">{custom ? `Picked: ${custom.name}` : "Pick one from the library"}</span>
        </span>
      </label>
      {choosing ? (
        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          aria-controls={open ? libraryId : undefined}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold text-accent hover:bg-accent-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {open ? "Hide voices" : custom ? "Change voice" : "Show voices"}
          <ChevronDown className={cn("size-4 transition-transform duration-200 motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
        </button>
      ) : null}
      {choosing && open ? (
        <div id={libraryId} className="rounded-2xl border border-border bg-canvas p-3 sm:p-4">
          <VoiceBrowser selectedId={custom?.id ?? null} onPick={pick} recommendedIds={[fallback.id]} initialSavedIds={savedVoiceIds} />
        </div>
      ) : null}
    </fieldset>
  );
}
