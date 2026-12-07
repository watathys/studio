"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Lightbulb, Loader2, Sparkles } from "lucide-react";
import { editMyScript, writeScriptForMe } from "@/app/app/projects/[id]/script/actions";
import { Button } from "@/components/ui/button";
import { InfoTip } from "@/components/ui/info-tip";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Choice = "idea" | "none";

const OPTIONS: { id: Choice; icon: typeof Lightbulb; title: string; info: string }[] = [
  { id: "idea", icon: Lightbulb, title: "I have a pretty good idea of the script", info: "Write it out roughly. We tidy it up for the ear and write three hooks for it." },
  { id: "none", icon: Sparkles, title: "I have no idea, write it for me", info: "We research the facts, then write the whole script and three hook options from your idea." },
];

/** "How much of the script do you have?" Both answers end on the editor, with the AI's version to change. */
export function ScriptWriter({ projectId, replacesScript }: { projectId: string; replacesScript: boolean }) {
  const router = useRouter();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [rough, setRough] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (task: () => ReturnType<typeof writeScriptForMe>) => {
    setError(null);
    startTransition(async () => {
      const res = await task();
      if (res.ok) router.push(`/app/projects/${projectId}/script/edit`);
      else setError(res.error);
    });
  };

  if (pending) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-input p-12 text-center">
        <Loader2 className="size-9 animate-spin text-brand" aria-hidden />
        <p className="text-xl font-black">{choice === "idea" ? "Polishing your script…" : "Writing your script…"}</p>
        <p className="text-sm text-muted-foreground">Keep this page open. It can take a minute or two.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div role="radiogroup" aria-label="How much of the script do you have?" className="grid gap-4 sm:grid-cols-2">
        {OPTIONS.map(({ id, icon: Icon, title, info }) => (
          <div key={id} className="relative">
            <button
              type="button"
              role="radio"
              aria-checked={choice === id}
              onClick={() => setChoice(id)}
              className={cn(
                "flex min-h-32 w-full flex-col justify-end gap-3 rounded-lg border-2 bg-card p-5 text-left transition-colors hover:border-foreground",
                choice === id ? "border-foreground" : "border-input",
              )}
            >
              <Icon className="size-6 text-brand" aria-hidden />
              <span className="pr-4 text-lg font-black leading-snug">{title}</span>
            </button>
            <InfoTip className="absolute right-3 top-3" align="end" label={`About: ${title}`}>
              {info}
            </InfoTip>
          </div>
        ))}
      </div>

      {choice === "idea" && (
        <div className="space-y-3">
          <Textarea
            value={rough}
            onChange={(e) => setRough(e.target.value)}
            autoFocus
            maxLength={12000}
            className="min-h-48 text-base"
            aria-label="Your rough script"
            placeholder="Write it however it comes out. It does not need to be neat."
          />
          <Button variant="brand" size="lg" disabled={rough.trim().length < 20} onClick={() => run(() => editMyScript(projectId, rough))}>
            I&apos;m done
            <ArrowRight aria-hidden />
          </Button>
        </div>
      )}

      {choice === "none" && (
        <Button variant="brand" size="lg" onClick={() => run(() => writeScriptForMe(projectId))}>
          <Sparkles aria-hidden />
          Write my script
        </Button>
      )}

      {replacesScript && choice && <p className="text-sm text-muted-foreground">This replaces your current script.</p>}

      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}

      <div className="border-t pt-5">
        <Button asChild variant="ghost">
          <Link href={`/app/projects/${projectId}/script`}>
            <ArrowLeft aria-hidden /> Back
          </Link>
        </Button>
      </div>
    </div>
  );
}
