"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Loader2, Pause, Play } from "lucide-react";
import { changeVoice } from "@/app/app/projects/[id]/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type VoiceOption = {
  id: string;
  name: string;
  vibe: string;
  best_for: string[];
  /** "Recommended", "Alternate" or null. */
  badge: string | null;
  previewUrl: string | null;
};

type Props = {
  projectId: string;
  voices: VoiceOption[];
  currentVoiceId: string;
  /** The script is approved, so picking a voice re-runs the voice step. */
  approved: boolean;
  job: { status: "queued" | "running" | "succeeded" | "failed" | "canceled"; error: string | null } | null;
  takes: { part: string; url: string; durationS: number; voiceName: string }[];
};

const partLabel = (part: string) => (part === "body" ? "Body" : `Hook ${part.slice(5)}`);

export function VoicePicker({ projectId, voices, currentVoiceId, approved, job, takes }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const working = job?.status === "queued" || job?.status === "running";

  useEffect(() => () => audio.current?.pause(), []);

  const togglePreview = (voice: VoiceOption) => {
    if (!voice.previewUrl) return;
    audio.current?.pause();
    if (playing === voice.id) {
      setPlaying(null);
      return;
    }
    const el = new Audio(voice.previewUrl);
    el.onended = () => setPlaying(null);
    audio.current = el;
    setPlaying(voice.id);
    void el.play().catch(() => setPlaying(null));
  };

  const choose = (voiceId: string) => {
    setError(null);
    startTransition(async () => {
      const res = await changeVoice(projectId, voiceId);
      if (!res.ok) setError(res.error);
      else if (res.voiceError) setError(res.voiceError);
      router.refresh();
    });
  };

  return (
    <section aria-labelledby="voice-heading" className="space-y-5">
      <div>
        <h2 id="voice-heading" className="text-xl font-black tracking-tight">
          Voice
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {approved
            ? "Changing the voice re-makes only the voice. The script and hooks stay as approved."
            : "Pick the voice now. It is made once you approve the script."}
        </p>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2">
        {voices.map((voice) => {
          const current = voice.id === currentVoiceId;
          return (
            <li key={voice.id} className={cn("rounded-lg border bg-card p-4", current && "border-2 border-foreground")}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-black">{voice.name}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{voice.vibe}</p>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  disabled={!voice.previewUrl}
                  onClick={() => togglePreview(voice)}
                  aria-label={
                    voice.previewUrl ? `${playing === voice.id ? "Pause" : "Play"} a sample of ${voice.name}` : `No sample for ${voice.name}`
                  }
                >
                  {playing === voice.id ? <Pause aria-hidden /> : <Play aria-hidden />}
                </Button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {voice.badge && <span className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-brand-foreground">{voice.badge}</span>}
                {voice.best_for.slice(0, 4).map((tag) => (
                  <span key={tag} className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold">
                    {tag}
                  </span>
                ))}
              </div>

              <div className="mt-3">
                {current ? (
                  <p className="flex items-center gap-1 text-sm font-semibold">
                    <Check className="size-4" aria-hidden /> In use
                  </p>
                ) : (
                  <Button variant="ghost" size="sm" className="-ml-3" disabled={pending} onClick={() => choose(voice.id)}>
                    Use this voice
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {(pending || working) && (
        <p className="flex items-center gap-2 text-sm font-semibold" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Making the voice… this takes about a minute.
        </p>
      )}

      {!pending && job?.status === "failed" && approved && (
        <div className="space-y-2">
          <p role="alert" className="text-sm font-semibold text-destructive">
            The voice could not be made{job.error ? `: ${job.error}` : "."}
          </p>
          <Button variant="outline" size="sm" onClick={() => choose(currentVoiceId)}>
            Try again
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}

      {takes.length > 0 && (
        <div className="space-y-2 border-t pt-4">
          <h3 className="font-black">Latest voice takes</h3>
          <ul className="space-y-2">
            {takes.map((take) => (
              <li key={take.part} className="flex flex-wrap items-center gap-3">
                <span className="w-16 text-sm font-semibold">{partLabel(take.part)}</span>
                <audio controls preload="none" src={take.url} className="h-9 max-w-full" aria-label={`${partLabel(take.part)} voice take`} />
                <span className="text-xs text-muted-foreground">
                  {take.durationS.toFixed(1)} s · {take.voiceName}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
