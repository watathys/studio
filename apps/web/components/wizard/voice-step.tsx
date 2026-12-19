"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowLeft, Loader2, Sparkles } from "lucide-react";
import type { VoiceListing } from "@lore/ai";
import { generateVideo } from "@/app/app/projects/[id]/voice/actions";
import { Button } from "@/components/ui/button";
import { VoiceBrowser } from "@/components/voices/voice-browser";

type Props = { projectId: string; currentVoiceId: string | null; recommendedIds: string[]; initialSavedIds: string[] };

/** Rows of voices from the whole ElevenLabs library, with search and filters. Pick one (or save it), then Generate. */
export function VoiceStep({ projectId, currentVoiceId, recommendedIds, initialSavedIds }: Props) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(currentVoiceId);
  const [selected, setSelected] = useState<VoiceListing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const pick = (voice: VoiceListing) => {
    setSelectedId(voice.id);
    setSelected(voice);
  };

  const generate = () => {
    if (!selectedId) return;
    setError(null);
    startTransition(async () => {
      const res = await generateVideo(projectId, { id: selectedId, publicOwnerId: selected?.publicOwnerId ?? null, name: selected?.name });
      if (res.ok) router.push(`/app/projects/${projectId}`);
      else setError(res.error);
    });
  };

  return (
    <div>
      <VoiceBrowser selectedId={selectedId} onPick={pick} recommendedIds={recommendedIds} initialSavedIds={initialSavedIds} />

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button asChild variant="ghost" size="sm">
              <Link href={`/app/projects/${projectId}/style`}>
                <ArrowLeft aria-hidden /> Back
              </Link>
            </Button>
            <div className="min-w-0 text-sm">
              <p className="truncate font-bold">{selectedId ? (selected ? `Voice: ${selected.name}` : "Voice picked") : "No voice picked yet"}</p>
              {error && (
                <p role="alert" className="text-xs font-semibold text-destructive">
                  {error}
                </p>
              )}
            </div>
          </div>
          <Button variant="brand" size="lg" disabled={!selectedId || pending} onClick={generate}>
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {pending ? "Starting…" : "Generate video"}
          </Button>
        </div>
      </div>
    </div>
  );
}
