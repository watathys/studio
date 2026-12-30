"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { videoLabel } from "@lore/shared";
import { dropScript, retryScript } from "@/app/app/(shell)/brands/[id]/generate/actions";
import type { ScriptEntry } from "@/lib/brands/scripts";
import type { TeamWorkView } from "@/lib/brands/team-work";
import { cn } from "@/lib/utils";
import { AdCard } from "./ad-card";
import { RunButton } from "./run-button";
import { ScriptCard, type ScriptChoices } from "./script-card";
import { RefreshWhileWriting, TeamProgress } from "./team-progress";
import type { VoiceChoice } from "./video-look";

type Props = {
  brandId: string;
  entries: readonly ScriptEntry[];
  /** The video to open first. */
  initialId: string | null;
  /** How far each one is, and what the finished scripts rest on. */
  team: TeamWorkView;
  choices: ScriptChoices;
  /** Per video: the voice it gets unless another is picked, by style id. */
  fallbackVoices: Readonly<Record<string, Readonly<Record<string, VoiceChoice>>>>;
  /** Shown when nothing is waiting. */
  empty: React.ReactNode;
};

const STATE_LABEL: Record<ScriptEntry["state"], string> = { ready: "Script ready", writing: "Being written", stopped: "Could not be written" };
const labelOf = ({ item, state }: ScriptEntry): string => (state === "ready" && item.purpose === "spec_ad" ? "Ready to generate" : STATE_LABEL[state]);

/**
 * The approved ideas on the left, the chosen one's script next to it. Every script stays mounted while you move
 * between them, so edits in one are still there when you come back to it.
 */
export function ScriptList({ brandId, entries, initialId, team, choices, fallbackVoices, empty }: Props) {
  const router = useRouter();
  const [picked, setPicked] = useState<string | null>(initialId);
  // Removing one takes it out of the list: fall back to the first script that is ready.
  const current = entries.find((e) => e.item.id === picked) ?? entries.find((e) => e.state === "ready") ?? entries[0];

  const generated = () => router.push(`/app/brands/${brandId}/review?side=generating`);

  return (
    <>
      {entries.some((e) => e.state === "writing") ? <RefreshWhileWriting /> : null}
      {current ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
          <nav aria-label="Videos" className="lg:sticky lg:top-8 lg:max-h-[calc(100dvh-4rem)] lg:self-start lg:overflow-y-auto">
            <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:p-0.5">
              {entries.map((e) => (
                <li key={e.item.id} className="shrink-0">
                  <EntryButton entry={e} selected={e.item.id === current.item.id} onPick={() => setPicked(e.item.id)} />
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0">
            {entries.map((e) => (
              <div key={`${e.item.id}-${e.state}-${e.item.updated_at}`} hidden={e.item.id !== current.item.id}>
                {e.state === "ready" && e.item.purpose === "spec_ad" ? (
                  <AdCard entry={e} onGenerated={generated} />
                ) : e.state === "ready" ? (
                  <ScriptCard
                    entry={e}
                    basis={team.basis[e.item.id] ?? null}
                    choices={choices}
                    fallbackVoices={fallbackVoices[e.item.id] ?? {}}
                    active={e.item.id === current.item.id}
                    onGenerated={generated}
                  />
                ) : (
                  <NotReady entry={e}>{e.state === "writing" ? <TeamProgress stage={team.stages[e.item.id] ?? null} kind={e.item.kind} /> : <Stopped entry={e} />}</NotReady>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        empty
      )}
    </>
  );
}

function EntryButton({ entry, selected, onPick }: { entry: ScriptEntry; selected: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      aria-current={selected ? "true" : undefined}
      onClick={onPick}
      className={cn(
        "w-60 rounded-xl px-3 py-2.5 text-left ring-1 transition-colors duration-150 lg:w-full",
        selected ? "bg-canvas-card shadow-subtle ring-border-strong" : "ring-border lg:ring-transparent lg:hover:bg-canvas-card/60",
      )}
    >
      <span className={cn("line-clamp-2 text-sm font-medium leading-snug", selected ? "text-navy-950" : "text-ink-secondary")}>{entry.item.title}</span>
      <span className={cn("mt-1 flex items-center gap-1.5 text-[13px]", entry.state === "ready" ? "text-accent" : entry.state === "stopped" ? "text-risk-caution" : "text-ink-muted")}>
        {entry.state === "writing" ? <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden /> : null}
        {entry.state === "stopped" ? <AlertTriangle className="size-3.5" aria-hidden /> : null}
        {labelOf(entry)}
      </span>
    </button>
  );
}

/** A video without a script to read: what it will be, and where it is. */
function NotReady({ entry: { item, state }, children }: { entry: ScriptEntry; children: React.ReactNode }) {
  return (
    <article aria-busy={state === "writing"} className="space-y-6">
      <header>
        <p className="text-[13px] text-ink-muted">{videoLabel(item)}</p>
        <h2 className="mt-1 font-serif text-[28px] leading-tight tracking-[-0.01em] text-navy-950 [text-wrap:balance]">{item.title}</h2>
        <p className="mt-2 max-w-[65ch] text-[15px] leading-relaxed text-ink-secondary">{item.idea}</p>
      </header>
      {children}
    </article>
  );
}

function Stopped({ entry: { item } }: { entry: ScriptEntry }) {
  return (
    <div className="space-y-4">
      <p role="alert" className="max-w-[65ch] text-[15px] text-ink">
        <span className="font-semibold">The script could not be written.</span> {item.note ?? "The writing stopped before it got to this one."}
      </p>
      <div className="flex flex-wrap gap-2">
        <RunButton action={retryScript.bind(null, item.brand_id, item.id)}>Try again</RunButton>
        <RunButton action={dropScript.bind(null, item.brand_id, item.id)} variant="ghost" confirm="Remove this video idea?">
          Remove
        </RunButton>
      </div>
    </div>
  );
}
