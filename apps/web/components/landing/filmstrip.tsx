"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import Image from "next/image";

/** Frames cut from our own renders, in the styles a customer can pick. Doubled so the CSS loop is seamless; hover pauses it. */
const TOP = ["styles/rubber-hose", "story/study", "styles/paper-pop-up", "styles/stick-figure", "styles/folk-art", "styles/light-painting", "styles/watercolor", "styles/mid-century", "styles/paper-diorama"];
const BOTTOM = ["styles/woodblock", "story/shout-out", "styles/paper-cutout", "styles/retro-anime", "styles/style-short", "styles/impasto", "story/hook", "styles/existential", "styles/collage"];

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
            <Image src={`/landing/${f}.jpg`} alt="" fill sizes="180px" className="object-cover" />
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
