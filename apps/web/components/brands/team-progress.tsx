"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ContentKind, ScriptStage } from "@lore/shared";
import { cn } from "@/lib/utils";

const REFRESH_MS = 6000;

type Step = { stage: ScriptStage; title: string; who: string };
const WRITE: Step = { stage: "write", title: "Write three versions", who: "Claude" };
const RESEARCH: Step = { stage: "research", title: "Find and open pages about it", who: "Research team in Atonom" };

/** Asks for the page again every few seconds while scripts are written, because each one takes a while. */
export function RefreshWhileWriting() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

/** How far this video is. Only one about something real is looked up first. */
export function TeamProgress({ stage, kind }: { stage: ScriptStage | null; kind: ContentKind }) {
  const steps = kind === "history_story" || stage === "research" ? [RESEARCH, WRITE] : [WRITE];
  const current = steps.findIndex((s) => s.stage === stage);

  return (
    <div>
      <p className="text-[15px] font-semibold text-ink" role="status">
        {stage ? "This one is being written" : "Waiting for its turn"}
      </p>
      <ol className="mt-3 space-y-1">
        {steps.map((step, i) => {
          const state = i < current ? "done" : i === current ? "now" : "next";
          return (
            <li key={step.stage} aria-current={state === "now" ? "step" : undefined} className="flex items-start gap-3 py-2">
              <span
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border",
                  state === "done" && "border-accent bg-accent text-white",
                  state === "now" && "border-2 border-accent border-t-transparent motion-safe:animate-spin",
                  state === "next" && "border-border-strong",
                )}
                aria-hidden
              >
                {state === "done" ? <Check className="size-3" /> : null}
              </span>
              <span className="min-w-0">
                <span className={cn("block text-[15px]", state === "next" ? "text-ink-muted" : "font-medium text-ink")}>{step.title}</span>
                <span className="block text-sm text-ink-secondary">{step.who}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-sm text-ink-secondary">The facts are checked when you press Generate video. You can leave this page.</p>
    </div>
  );
}
