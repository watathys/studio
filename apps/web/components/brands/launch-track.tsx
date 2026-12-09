"use client";

import { motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import type { LaunchStep } from "@lore/shared";
import { cn } from "@/lib/utils";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

/**
 * The six steps as a track: done steps are filled, the current one is lit, the rest wait. The line fills up to the
 * current step on load, once, so the page opens on progress rather than a checklist.
 */
export function LaunchTrack({ steps, next }: { steps: LaunchStep[]; next: React.ReactNode }) {
  const reduce = useReducedMotion();
  const currentIndex = Math.max(0, steps.findIndex((s) => s.state === "current"));
  const doneCount = steps.filter((s) => s.state === "done").length;
  const fill = steps.length > 1 ? Math.min(currentIndex, steps.length - 1) / (steps.length - 1) : 0;

  return (
    <section aria-labelledby="launch-heading" className="overflow-hidden rounded-3xl border border-border bg-canvas-card shadow-subtle">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 pt-6 sm:px-8">
        <h2 id="launch-heading" className="text-[15px] font-semibold text-ink">
          Getting you posting
        </h2>
        <p className="text-sm tabular-nums text-ink-muted">
          {doneCount} of {steps.length} done
        </p>
      </div>

      {/* Desktop: a horizontal track */}
      <ol className="relative mx-6 mt-8 hidden grid-cols-6 sm:mx-8 md:grid">
        <span className="absolute left-[8.33%] right-[8.33%] top-[13px] h-[2px] rounded-full bg-border" aria-hidden />
        <motion.span
          className="absolute left-[8.33%] top-[13px] h-[2px] origin-left rounded-full bg-accent"
          style={{ width: "83.34%" }}
          initial={{ scaleX: reduce ? fill : 0 }}
          animate={{ scaleX: fill }}
          transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.15 }}
          aria-hidden
        />
        {steps.map((s, i) => (
          <li key={s.id} className="relative flex flex-col items-center px-2 text-center" aria-current={s.state === "current" ? "step" : undefined}>
            <Node state={s.state} index={i} reduce={!!reduce} />
            <p className={cn("mt-3 text-[13px] font-medium leading-snug", s.state === "waiting" ? "text-ink-faint" : "text-ink")}>{s.title}</p>
            <span className="sr-only">{s.state === "done" ? "Done" : s.state === "current" ? "Next" : "Later"}</span>
          </li>
        ))}
      </ol>

      {/* Phone: a vertical list */}
      <ol className="mx-6 mt-5 space-y-3 md:hidden">
        {steps.map((s, i) => (
          <li key={s.id} className="flex items-center gap-3" aria-current={s.state === "current" ? "step" : undefined}>
            <Node state={s.state} index={i} reduce={!!reduce} />
            <span className={cn("text-sm font-medium", s.state === "waiting" ? "text-ink-faint" : "text-ink")}>{s.title}</span>
          </li>
        ))}
      </ol>

      <div className="mt-8 border-t border-border-subtle bg-canvas-subtle/60 px-6 py-5 sm:px-8">{next}</div>
    </section>
  );
}

function Node({ state, index, reduce }: { state: LaunchStep["state"]; index: number; reduce: boolean }) {
  const enter = reduce
    ? {}
    : { initial: { scale: 0.6, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: "spring" as const, bounce: 0.3, duration: 0.5, delay: 0.1 + index * 0.07 } };

  if (state === "done") {
    return (
      <motion.span {...enter} className="relative z-10 grid size-7 shrink-0 place-items-center rounded-full bg-accent text-white shadow-[0_0_0_4px_var(--canvas-card)]">
        <Check className="size-3.5" strokeWidth={3} aria-hidden />
      </motion.span>
    );
  }
  if (state === "current") {
    return (
      <motion.span {...enter} className="relative z-10 grid size-7 shrink-0 place-items-center rounded-full bg-canvas-card shadow-[0_0_0_4px_var(--canvas-card)] ring-2 ring-accent">
        <span className="absolute inset-0 rounded-full ring-2 ring-accent/40 motion-safe:animate-ping" aria-hidden />
        <span className="text-[12px] font-semibold text-accent">{index + 1}</span>
      </motion.span>
    );
  }
  return (
    <motion.span {...enter} className="relative z-10 grid size-7 shrink-0 place-items-center rounded-full bg-canvas-card text-[12px] font-medium text-ink-faint shadow-[0_0_0_4px_var(--canvas-card)] ring-1 ring-border-strong">
      {index + 1}
    </motion.span>
  );
}
