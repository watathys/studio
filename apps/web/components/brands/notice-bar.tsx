"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const OFFSET = 12;

export type Notice = { id: string; text: string; action?: React.ReactNode };

type Props = { notice: Notice | null; onClose: () => void };

/** What just happened, with the way back or on, over the bottom of the page. It stays until it is closed or replaced. */
export function NoticeBar({ notice, onClose }: Props) {
  const y = useReducedMotion() ? 0 : OFFSET;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-30 flex justify-center md:bottom-6 md:left-[264px]">
      <AnimatePresence mode="popLayout" initial={false}>
        {notice ? (
          <motion.div
            key={notice.id}
            initial={{ opacity: 0, y }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="pointer-events-auto flex max-w-xl items-center gap-1 rounded-xl border border-border bg-canvas-card py-1 pl-4 pr-1 text-sm text-ink shadow-[0_8px_30px_rgb(10_14_31/0.14)]"
          >
            <span className="min-w-0 py-2 pr-2">{notice.text}</span>
            {notice.action}
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-canvas-subtle hover:text-ink">
              <X className="size-4" aria-hidden />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export const noticeActionClass =
  "inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 font-semibold text-accent transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-accent-subtle motion-safe:active:scale-[0.97]";
