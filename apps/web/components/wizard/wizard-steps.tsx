"use client";

import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { stepIndexOf, WIZARD_STEPS } from "@/lib/wizard/steps";
import { cn } from "@/lib/utils";

/** Shows where you are in the four steps. Hidden on the results and review pages. */
export function WizardSteps({ projectId }: { projectId: string }) {
  const current = stepIndexOf(usePathname(), projectId);
  if (current < 0) return null;

  return (
    <nav aria-label="Steps" className="border-b bg-background">
      <ol className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3 text-sm font-semibold sm:gap-3">
        {WIZARD_STEPS.map((step, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={step.id} aria-current={active ? "step" : undefined} className="flex flex-1 items-center gap-2 last:flex-none sm:gap-3">
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-black",
                  active && "border-foreground bg-foreground text-background",
                  done && "border-brand bg-brand text-brand-foreground",
                  !active && !done && "border-input text-muted-foreground",
                )}
              >
                {done ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              <span className={cn(active ? "text-foreground" : "hidden text-muted-foreground sm:inline")}>{step.label}</span>
              {i < WIZARD_STEPS.length - 1 && <span aria-hidden className={cn("h-0.5 flex-1 rounded-full", done ? "bg-brand" : "bg-input/60")} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
