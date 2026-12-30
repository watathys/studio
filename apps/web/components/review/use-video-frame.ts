"use client";

import { useEffect, type RefObject } from "react";
import { frameAtTime, frameOfMediaTime, seekTime } from "@lore/shared";

/** While playing, tell the page about every 4th frame (about 8 times a second) so it is not redrawn 30 times a second. */
const PLAYING_REPORT_EVERY = 4;

type Input = {
  videoRef: RefObject<HTMLVideoElement | null>;
  url: string;
  fps: number;
  /** Frame to show when the video has loaded (keeps your place when you switch videos). */
  startFrame: number;
  /** Where the video is: the exact frame when paused, about 8 times a second while playing. */
  onFrame: (frame: number, paused: boolean) => void;
};

/** Follows a video frame by frame. The video must be remounted when its `url` changes. */
export function useVideoFrame({ videoRef, url, fps, startFrame, onFrame }: Input): void {
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let alive = true;
    let last = -1;
    const report = (f: number, force: boolean) => {
      if (!alive) return;
      if (force || v.paused || Math.abs(f - last) >= PLAYING_REPORT_EVERY || f < last) {
        last = f;
        onFrame(f, v.paused);
      }
    };
    const exact = () => report(frameAtTime(v.currentTime, fps), true);

    // requestVideoFrameCallback says exactly which frame was just shown. Without it, read the clock.
    let handle = 0;
    const hasCallback = typeof v.requestVideoFrameCallback === "function";
    const onVideoFrame: VideoFrameRequestCallback = (_now, meta) => {
      report(frameOfMediaTime(meta.mediaTime, fps), false);
      handle = v.requestVideoFrameCallback(onVideoFrame);
    };
    const onRaf = () => {
      report(frameAtTime(v.currentTime, fps), false);
      handle = requestAnimationFrame(onRaf);
    };
    handle = hasCallback ? v.requestVideoFrameCallback(onVideoFrame) : requestAnimationFrame(onRaf);

    const onLoaded = () => {
      if (startFrame > 0) v.currentTime = seekTime(startFrame, fps);
      else exact();
    };
    v.addEventListener("loadedmetadata", onLoaded);
    v.addEventListener("seeked", exact);
    v.addEventListener("pause", exact);
    v.addEventListener("play", exact);
    v.addEventListener("ended", exact);
    if (v.readyState >= 1) exact();

    return () => {
      alive = false;
      if (hasCallback) v.cancelVideoFrameCallback(handle);
      else cancelAnimationFrame(handle);
      v.removeEventListener("loadedmetadata", onLoaded);
      v.removeEventListener("seeked", exact);
      v.removeEventListener("pause", exact);
      v.removeEventListener("play", exact);
      v.removeEventListener("ended", exact);
    };
    // startFrame only matters when this video loads; the video is remounted per url (key), so it is stable here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoRef, url, fps, onFrame]);
}
