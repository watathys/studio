"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import { Check, KeyRound } from "lucide-react";

/* Three steps, each shown as a piece of the product rather than an icon tile. All sample content. */

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const FILES = [
  { name: "README.md", read: true },
  { name: "CHANGELOG.md", read: true },
  { name: "docs/getting-started.md", read: true },
  { name: "src/sync/queue.ts", read: true },
  { name: "src/app/pricing.tsx", read: true },
  { name: ".env.production", read: false },
];

function ReadPanel({ live }: { live: boolean }) {
  return (
    <div className="relative">
      <p className="mb-4 font-mono text-[12px] text-ink-muted">github.com/you/your-app · read-only</p>
      <ul className="relative space-y-1 font-mono text-[13px]">
        {live ? (
          <motion.li
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-8 rounded-md bg-accent/10"
            animate={{ y: [0, 36 * (FILES.length - 1), 0] }}
            transition={{ duration: 4.2, ease: "easeInOut", repeat: Infinity }}
          />
        ) : null}
        {FILES.map((f, i) => (
          <motion.li
            key={f.name}
            className="relative flex h-8 items-center justify-between gap-3 px-2"
            initial={live ? { opacity: 0, x: -8 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, ease: EASE_OUT, delay: live ? 0.1 + i * 0.07 : 0 }}
          >
            <span className={`min-w-0 truncate ${f.read ? "text-ink-secondary" : "text-ink-faint line-through"}`}>{f.name}</span>
            {f.read ? (
              <Check className="size-4 shrink-0 text-risk-safe" aria-label="read" />
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-risk-review-bg px-2 py-0.5 font-sans text-[12px] font-medium text-risk-review">
                <KeyRound className="size-3" aria-hidden />
                skipped: looks like a key
              </span>
            )}
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

const BRIEF = [
  ["What it is", "A study app that turns your notes into short podcasts."],
  ["Who it’s for", "Students cramming before exams."],
  ["Voice", "Warm, quick, a little dry."],
  ["Never say", "“Revolutionary.” “Game-changing.”"],
];

function BriefPanel({ live }: { live: boolean }) {
  return (
    <div>
      <p className="mb-4 font-mono text-[12px] text-ink-muted">brief.md · edited by you</p>
      <dl className="space-y-4">
        {BRIEF.map(([k, v], i) => (
          <motion.div
            key={k}
            initial={live ? { opacity: 0, y: 10, filter: "blur(4px)" } : false}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: live ? 0.1 + i * 0.12 : 0 }}
          >
            <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-faint">{k}</dt>
            <dd className="mt-0.5 text-[15px] leading-snug text-ink">{v}</dd>
          </motion.div>
        ))}
      </dl>
    </div>
  );
}

const QUEUE = [
  { thumb: "/landing/thumb-2.jpg", title: "Offline mode is here", when: "Tuesday" },
  { thumb: "/landing/thumb-6.jpg", title: "Three ways to share a deck", when: "Thursday" },
  { thumb: "/landing/thumb-10.jpg", title: "Why we rebuilt search", when: "Saturday" },
];

function QueuePanel({ live }: { live: boolean }) {
  return (
    <div>
      <p className="mb-4 font-mono text-[12px] text-ink-muted">This week’s queue</p>
      <ul className="space-y-3">
        {QUEUE.map((q, i) => (
          <motion.li
            key={q.title}
            className="flex items-center gap-3.5"
            initial={live ? { opacity: 0, y: 12 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT, delay: live ? 0.1 + i * 0.1 : 0 }}
          >
            <Image src={q.thumb} alt="" width={36} height={64} className="h-16 w-9 shrink-0 rounded-md object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-medium text-ink">{q.title}</p>
              <p className="text-[13px] text-ink-muted">{q.when}</p>
            </div>
            <ApproveChip live={live} delay={0.7 + i * 0.35} />
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

/** Starts as "Waiting for you", then flips to Approved with a small pop, as if the visitor clicked it. */
function ApproveChip({ live, delay }: { live: boolean; delay: number }) {
  return (
    <span className="relative inline-grid shrink-0 text-[12px] font-medium">
      <motion.span
        className="col-start-1 row-start-1 rounded-md bg-accent-subtle px-2 py-1 text-accent"
        initial={live ? { opacity: 1 } : { opacity: 0 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.2, delay: live ? delay : 0 }}
      >
        Waiting for you
      </motion.span>
      <motion.span
        className="col-start-1 row-start-1 inline-flex items-center justify-center gap-1 rounded-md bg-risk-safe-bg px-2 py-1 text-risk-safe"
        initial={live ? { opacity: 0, scale: 0.7 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", bounce: 0.4, duration: 0.45, delay: live ? delay : 0 }}
      >
        <Check className="size-3" strokeWidth={3} aria-hidden />
        Approved
      </motion.span>
    </span>
  );
}

const STEPS = [
  {
    title: "Connect your repo",
    body: "Read-only. We read your docs, changelog and recent work, and skip any file that looks like it holds a key.",
    Panel: ReadPanel,
  },
  {
    title: "Check the brief",
    body: "We write down what you make, who it’s for and how you sound. Change any line; every video follows it.",
    Panel: BriefPanel,
  },
  {
    title: "Approve each video",
    body: "New videos land in your queue every week. Approve, edit the script, or skip. Nothing posts without you.",
    Panel: QueuePanel,
  },
];

const card =
  "rounded-3xl border border-border bg-canvas-card p-6 shadow-[0_1px_2px_rgb(10_14_31/0.04),0_30px_60px_-30px_rgb(10_14_31/0.25)]";

const heading = (id?: string) => (
  <h2 id={id} className="type-display max-w-xl text-[clamp(2.25rem,4.2vw,3.5rem)] text-navy-950">
    From your changelog to a finished video, every week.
  </h2>
);

/** Desktop: the section pins while three screens of scroll walk through the steps. */
function PinnedStory() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const fill = useSpring(scrollYProgress, { stiffness: 140, damping: 26 });

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    setActive(Math.min(STEPS.length - 1, Math.max(0, Math.floor(v * STEPS.length))));
  });

  const ActivePanel = STEPS[active]?.Panel ?? ReadPanel;

  return (
    <div ref={ref} className="relative hidden h-[300vh] lg:block">
      <div className="sticky top-0 flex h-dvh items-center">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-[1fr_1.05fr] items-center gap-16 px-5">
          <div>
            {heading("how-heading")}
            <ol className="relative mt-12 space-y-7 pl-8">
              <span className="absolute bottom-1 left-0 top-1 w-[2px] rounded-full bg-border" aria-hidden />
              <motion.span
                className="absolute left-0 top-1 h-[calc(100%-8px)] w-[2px] origin-top rounded-full bg-accent"
                style={{ scaleY: fill }}
                aria-hidden
              />
              {STEPS.map((s, i) => (
                <li key={s.title} aria-current={i === active ? "step" : undefined}>
                  <motion.div animate={{ opacity: i === active ? 1 : 0.38 }} transition={{ duration: 0.3 }}>
                    <p className="font-mono text-[12px] text-ink-faint">0{i + 1}</p>
                    <h3 className="mt-0.5 text-xl font-semibold tracking-[-0.01em] text-ink">{s.title}</h3>
                    <p className="mt-1.5 max-w-md text-[15px] leading-relaxed text-ink-secondary">{s.body}</p>
                  </motion.div>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative">
            <div className="absolute -inset-10 -z-10 rounded-[3rem] bg-[radial-gradient(closest-side,rgb(47_91_255/0.14),transparent)]" aria-hidden />
            <div className={`${card} min-h-[360px] p-8`}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active}
                  initial={{ opacity: 0, y: 16, scale: 0.98, filter: "blur(6px)" }}
                  animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -16, scale: 0.98, filter: "blur(6px)" }}
                  transition={{ type: "spring", bounce: 0, duration: 0.5 }}
                >
                  <ActivePanel live />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Phones, tablets and reduced motion: the same steps, stacked, nothing pinned. */
function StackedStory({ forceVisible }: { forceVisible: boolean }) {
  return (
    <div className={`mx-auto max-w-6xl px-5 py-24 ${forceVisible ? "" : "lg:hidden"}`}>
      {heading(forceVisible ? "how-heading" : undefined)}
      <ol className="mt-12 grid gap-12 md:grid-cols-3 md:gap-6">
        {STEPS.map(({ title, body, Panel }, i) => (
          <li key={title} className="min-w-0">
            <div className={`${card} p-5`}>
              <Panel live={false} />
            </div>
            <p className="mt-6 font-mono text-[12px] text-ink-faint">0{i + 1}</p>
            <h3 className="mt-0.5 text-lg font-semibold tracking-[-0.01em] text-ink">{title}</h3>
            <p className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-ink-secondary">{body}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function HowItWorks() {
  const reduce = useReducedMotion();
  return (
    <section id="how" aria-labelledby="how-heading" className="relative scroll-mt-0 bg-canvas-subtle">
      {reduce ? null : <PinnedStory />}
      <StackedStory forceVisible={!!reduce} />
    </section>
  );
}
