"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { chooseStyle } from "@/app/app/projects/[id]/style/actions";
import { LoopingVideo } from "@/components/looping-video";
import { Button } from "@/components/ui/button";
import type { StyleCard } from "@/lib/projects/data";
import { cn } from "@/lib/utils";
import { StyleExpanded, type Origin } from "./style-expanded";

/** The style's clip filling a 9:16 frame, or a plain frame while the style has no clip yet. */
export function StyleClip({ style }: { style: StyleCard }) {
  return style.previewUrl ? (
    <LoopingVideo src={style.previewUrl} label={`${style.name} style preview`} />
  ) : (
    <div className="flex size-full flex-col items-center justify-center gap-2 bg-secondary p-3 text-center">
      <span className="size-3 rounded-full bg-brand" aria-hidden />
      <span className="text-xs font-semibold text-muted-foreground">Preview coming soon</span>
    </div>
  );
}

/**
 * The styles as their videos, with the name underneath. Hovering one tints it dark; clicking it brings it up to the
 * middle of the screen, big, while the rest carry on playing, blurred, behind it. More styles are just more tiles.
 */
export function StylePicker({ projectId, styles, selectedVersionId }: { projectId: string; styles: StyleCard[]; selectedVersionId: string | null }) {
  const router = useRouter();
  const [selected, setSelected] = useState(selectedVersionId);
  const [open, setOpen] = useState<{ style: StyleCard; origin: Origin } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const confirm = (style: StyleCard) => {
    setError(null);
    startTransition(async () => {
      const res = await chooseStyle(projectId, style.versionId);
      if (!res.ok) return setError(res.error);
      setSelected(style.versionId);
      router.push(`/app/projects/${projectId}/voice`);
    });
  };

  const back = (
    <Button asChild variant="ghost">
      <Link href={`/app/projects/${projectId}/script/edit`}>
        <ArrowLeft aria-hidden /> Back
      </Link>
    </Button>
  );

  if (styles.length === 0) {
    return (
      <div className="space-y-6">
        <p className="rounded-lg border-2 border-dashed border-input p-6 text-muted-foreground">
          No style is published yet, so a video cannot be planned. Run <code>pnpm dev:seed</code> to add Lantern Pro.
        </p>
        {back}
      </div>
    );
  }

  return (
    <div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
        {styles.map((style) => {
          const chosen = style.versionId === selected;
          return (
            <li key={style.versionId}>
              <button
                type="button"
                aria-label={`Preview ${style.name}`}
                onClick={(e) => {
                  const frame = e.currentTarget.querySelector<HTMLElement>("[data-frame]")!;
                  const r = frame.getBoundingClientRect();
                  const at = frame.querySelector("video")?.currentTime ?? 0;
                  setError(null);
                  setOpen({ style, origin: { left: r.left, top: r.top, width: r.width, height: r.height, at } });
                }}
                className="group block w-full text-left"
              >
                <span
                  data-frame
                  className={cn(
                    "relative block aspect-[9/16] overflow-hidden rounded-lg bg-secondary ring-2 ring-offset-2 ring-offset-background transition-shadow",
                    chosen ? "ring-brand" : "ring-transparent",
                  )}
                >
                  <StyleClip style={style} />
                  <span aria-hidden className="absolute inset-0 bg-black/0 transition-colors duration-200 group-hover:bg-black/45 group-focus-visible:bg-black/45" />
                </span>
                <span className="mt-2 flex items-center gap-1.5 text-lg font-black leading-tight">
                  {style.name}
                  {chosen && <Check className="size-4 text-brand" aria-label="Your style" />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {error && !open && (
        <p role="alert" className="mt-4 text-sm font-semibold text-destructive">
          {error}
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
        {back}
        {selected && (
          <Button variant="brand" size="lg" onClick={() => router.push(`/app/projects/${projectId}/voice`)}>
            Next
            <ArrowRight aria-hidden />
          </Button>
        )}
      </div>

      {open && <StyleExpanded style={open.style} origin={open.origin} pending={pending} error={error} onConfirm={() => confirm(open.style)} onClose={() => setOpen(null)} />}
    </div>
  );
}
