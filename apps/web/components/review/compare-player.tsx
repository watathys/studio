"use client";

import type { RefObject } from "react";

/** The other version, muted, following the main player. It has no controls: you drive both from the main one. */
export function ComparePlayer({ videoRef, url, label }: { videoRef: RefObject<HTMLVideoElement | null>; url: string | null; label: string }) {
  return (
    <figure className="min-w-0 flex-1">
      <div className="relative aspect-[9/16] w-full overflow-hidden rounded-xl border-2 border-input bg-black">
        {url ? (
          <video ref={videoRef} key={url} src={url} muted playsInline preload="auto" disablePictureInPicture className="absolute inset-0 size-full object-cover" aria-label={`Video, ${label}`} />
        ) : (
          <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-white/80">Not rendered for this hook.</p>
        )}
      </div>
      <figcaption className="mt-1 text-center text-sm font-semibold">{label}</figcaption>
    </figure>
  );
}
