"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import Image from "next/image";

/** Frames cut from our own renders, in both house styles. Doubled so the CSS loop is seamless; hover pauses it. */
const TOP = ["strip-0", "lantern", "reel-4", "strip-2", "reel-8", "strip-4", "reel-12", "strip-5"];
const BOTTOM = ["reel-16", "strip-1", "lantern", "reel-19", "strip-3", "reel-12", "strip-0", "reel-8"];

function Row({ frames, reverse, isPaused }: { frames: string[]; reverse?: boolean; isPaused: boolean }) {
  const doubled = [...frames, ...frames];
  return (
    <div className="marquee overflow-hidden" data-paused={isPaused ? "" : undefined}>
      <ul className="marquee-track gap-4 pr-4" data-reverse={reverse ? "" : undefined}>
        {doubled.map((f, i) => (
          <li
            key={`${f}-${i}`}
            aria-hidden={i >= frames.length}
            className="relative aspect-[9/16] w-[150px] shrink-0 overflow-hidden rounded-xl shadow-[0_12px_28px_-14px_rgb(10_14_31/0.35)] sm:w-[180px]"
          >
            <Image src={`/landing/frames/${f}.jpg`} alt="" fill sizes="180px" className="object-cover" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Filmstrip() {
  const [isPaused, setIsPaused] = useState(false);
  return (
    <section aria-label="Frames from videos Lore Studio made" className="relative space-y-4 py-10">
      <Row frames={TOP} isPaused={isPaused} />
      <Row frames={BOTTOM} reverse isPaused={isPaused} />
      <button
        type="button"
        onClick={() => setIsPaused((p) => !p)}
        aria-label={isPaused ? "Play the filmstrip" : "Pause the filmstrip"}
        className="absolute bottom-0 right-5 grid size-11 place-items-center rounded-full text-ink-muted transition-[color,transform] duration-100 hover:text-ink active:scale-[0.94] [&_svg]:size-4"
      >
        {isPaused ? <Play /> : <Pause />}
      </button>
    </section>
  );
}
