"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { SourceBox } from "@/components/landing/source-box";

const LINE = "Make the video you would stop scrolling for.".split(" ");

function Word({ word, i, progress }: { word: string; i: number; progress: MotionValue<number> }) {
  const start = i / LINE.length;
  const opacity = useTransform(progress, [start, start + 1 / LINE.length], [0.18, 1]);
  return (
    <motion.span className="mr-[0.22em] inline-block" style={{ opacity }}>
      {word}
    </motion.span>
  );
}

/** The page's second moment: the closing line lights up word by word as it scrolls into view. */
export function ClosingCta() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 85%", "start 25%"] });

  return (
    <section aria-labelledby="cta-heading" className="px-3 py-3 sm:px-5 sm:py-5">
      <div
        ref={ref}
        className="relative isolate overflow-hidden rounded-[2rem] bg-[rgb(10_14_31)] px-6 py-24 text-white sm:px-12 lg:py-32"
      >
        <div
          className="absolute -right-40 -top-40 -z-10 size-[640px] rounded-full bg-[radial-gradient(closest-side,rgb(47_91_255/0.55),transparent)] blur-2xl"
          aria-hidden
        />
        <div
          className="absolute -bottom-56 left-10 -z-10 size-[560px] rounded-full bg-[radial-gradient(closest-side,rgb(255_170_80/0.28),transparent)] blur-2xl"
          aria-hidden
        />
        <div className="mx-auto max-w-5xl">
          <h2 id="cta-heading" className="type-display text-[clamp(2.75rem,7vw,6rem)] text-white">
            <span className="sr-only">{LINE.join(" ")}</span>
            <span aria-hidden>
              {reduce
                ? LINE.join(" ")
                : LINE.map((w, i) => <Word key={`${w}-${i}`} word={w} i={i} progress={scrollYProgress} />)}
            </span>
          </h2>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/65">
            Paste your website. Your first video waits for you to watch it, and nothing posts until you say so.
          </p>
          <div className="mt-10 [&_p]:text-white/55">
            <SourceBox />
          </div>
        </div>
      </div>
    </section>
  );
}
