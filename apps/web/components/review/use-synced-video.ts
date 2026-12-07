"use client";

import { useEffect, type RefObject } from "react";

/**
 * Makes `other` follow `main`: same play/pause, same position. `other` is muted and has no controls of its own.
 * `resetKey` changes when either video element is replaced (a different hook or version), so the listeners move to the new one.
 * While playing, a slow check pulls it back if it drifts more than a couple of frames.
 */
export function useSyncedVideo(main: RefObject<HTMLVideoElement | null>, other: RefObject<HTMLVideoElement | null>, enabled: boolean, resetKey: string) {
  useEffect(() => {
    const m = main.current;
    const o = other.current;
    if (!enabled || !m || !o) return;

    const align = () => {
      if (Math.abs(o.currentTime - m.currentTime) > 0.001) o.currentTime = m.currentTime;
    };
    const onPlay = () => {
      align();
      void o.play().catch(() => undefined);
    };
    const onPause = () => {
      o.pause();
      align();
    };
    const onRate = () => {
      o.playbackRate = m.playbackRate;
    };

    m.addEventListener("play", onPlay);
    m.addEventListener("pause", onPause);
    m.addEventListener("seeked", align);
    m.addEventListener("ratechange", onRate);
    o.addEventListener("loadedmetadata", align);
    const drift = window.setInterval(() => {
      if (!m.paused && Math.abs(o.currentTime - m.currentTime) > 0.07) o.currentTime = m.currentTime;
    }, 400);
    align();
    if (!m.paused) onPlay();

    return () => {
      window.clearInterval(drift);
      m.removeEventListener("play", onPlay);
      m.removeEventListener("pause", onPause);
      m.removeEventListener("seeked", align);
      m.removeEventListener("ratechange", onRate);
      o.removeEventListener("loadedmetadata", align);
      o.pause();
    };
  }, [main, other, enabled, resetKey]);
}
