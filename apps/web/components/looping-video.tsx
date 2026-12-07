import { cn } from "@/lib/utils";

/** Muted, inline, endlessly looping clip (autoplays on mobile Safari too). */
export function LoopingVideo({
  src,
  poster,
  className,
  label,
}: {
  src: string;
  poster?: string | null;
  className?: string;
  label: string;
}) {
  return (
    <video
      className={cn("size-full object-cover", className)}
      src={src}
      poster={poster ?? undefined}
      autoPlay
      loop
      muted
      playsInline
      preload="metadata"
      aria-label={label}
    />
  );
}
