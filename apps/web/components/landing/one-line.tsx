"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";

/* The idea of the whole page in one picture: a story, then one line about the product. */

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
/** How much of the video is story. The rest is the shout-out. */
const STORY_SHARE = 0.9;
const IN_VIEW = { once: true, amount: 0.35 } as const;

const BEATS = [
  { still: "hook", part: "The hook", line: "Does an all-nighter actually work?" },
  { still: "study", part: "The story", line: "In 1924, two Cornell researchers checked." },
  { still: "point", part: "The point", line: "Sleep helps you keep what you learned." },
  { still: "shout-out", part: "The shout-out", line: "Junbi turns your notes into a podcast.", isShoutOut: true },
];

function Beat({ beat, i }: { beat: (typeof BEATS)[number]; i: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.li
      className="w-[62vw] max-w-[260px] shrink-0 snap-start sm:w-auto sm:max-w-none"
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={IN_VIEW}
      transition={{ duration: 0.6, ease: EASE_OUT, delay: i * 0.07 }}
    >
      <div
        className={`relative aspect-square overflow-hidden rounded-2xl ${
          beat.isShoutOut ? "ring-[3px] ring-accent ring-offset-4 ring-offset-canvas" : ""
        }`}
      >
        <Image src={`/landing/story/${beat.still}.jpg`} alt="" fill sizes="(min-width: 640px) 270px, 62vw" className="object-cover object-[50%_38%]" />
      </div>
      <p className={`mt-5 text-sm font-medium ${beat.isShoutOut ? "text-accent" : "text-ink-muted"}`}>{beat.part}</p>
      <p className="mt-1 text-lg leading-snug text-ink">{beat.line}</p>
    </motion.li>
  );
}

function Length() {
  const reduce = useReducedMotion();
  const grow = (delay: number, duration: number) => ({
    initial: reduce ? false : { scaleX: 0 },
    whileInView: { scaleX: 1 },
    viewport: IN_VIEW,
    transition: { duration, ease: EASE_OUT, delay },
  });
  return (
    <div className="mt-12 flex gap-1.5 text-sm font-medium" role="img" aria-label="Most of the video is the story. A small part near the end is about you.">
      <div style={{ flexGrow: STORY_SHARE, flexBasis: 0 }}>
        <motion.div className="h-3 origin-left rounded-l-full bg-navy-950" {...grow(0.3, 0.9)} />
        <p className="mt-2.5 text-ink-secondary">The story</p>
      </div>
      <div style={{ flexGrow: 1 - STORY_SHARE, flexBasis: 0 }}>
        <motion.div className="h-3 origin-left rounded-r-full bg-accent" {...grow(1.1, 0.35)} />
        <p className="mt-2.5 text-accent">You</p>
      </div>
    </div>
  );
}

export function OneLine() {
  return (
    <section id="idea" aria-labelledby="idea-heading" className="scroll-mt-20 overflow-x-clip">
      <div className="mx-auto max-w-6xl px-5 py-24 lg:py-32">
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-end lg:gap-16">
          <h2 id="idea-heading" className="type-display text-[clamp(2.25rem,4.4vw,3.5rem)] text-navy-950">
            The story comes first. You get one line.
          </h2>
          <p className="max-w-md text-lg leading-relaxed text-ink-secondary">
            Nobody opens Instagram to hear about your product. So we tell them something they’d want to hear anyway,
            and mention you once near the end.
          </p>
        </div>
        <ul className="-mx-5 mt-14 flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 pb-2 pt-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
          {BEATS.map((b, i) => (
            <Beat key={b.part} beat={b} i={i} />
          ))}
        </ul>
        <Length />
        <p className="mt-6 text-sm text-ink-muted">Sample script, with pictures from a video we made for Junbi, a study app.</p>
      </div>
    </section>
  );
}
