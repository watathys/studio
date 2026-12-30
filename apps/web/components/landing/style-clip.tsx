"use client";

import { useEffect, useRef } from "react";
import { useInView, useReducedMotion } from "motion/react";

/** A style's preview: a still until it scrolls into view, then a muted loop. Stays still for reduced motion. */
export function StyleClip({ src, poster, label, className }: { src: string; poster: string; label: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const isInView = useInView(ref, { amount: 0.3 });
  const reduce = useReducedMotion();

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    // A browser may refuse to autoplay (battery saver); the still is a fine picture on its own.
    if (isInView && !reduce) void video.play().catch(() => undefined);
    else video.pause();
  }, [isInView, reduce]);

  return (
    <video ref={ref} src={src} poster={poster} loop muted playsInline preload="none" aria-label={label} className={`size-full object-cover ${className ?? ""}`} />
  );
}
