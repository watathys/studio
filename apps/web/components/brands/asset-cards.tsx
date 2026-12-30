import { removeClip } from "@/app/app/(shell)/brands/[id]/assets/actions";
import type { ClipView, DrawingView } from "@/lib/brands/assets";
import { countOf } from "./format";
import { RunButton } from "./run-button";

const usedIn = (uses: number): string => (uses ? `Used in ${countOf(uses, "video")}` : "Not used yet");

/** A stretch of film of the client's website. */
export function ClipCard({ brandId, clip }: { brandId: string; clip: ClipView }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-border bg-canvas-card shadow-subtle">
      {clip.video ? (
        <video controls muted playsInline preload="none" poster={clip.poster ?? undefined} src={clip.video} aria-label={clip.description} className="aspect-[1438/900] w-full bg-canvas-subtle" />
      ) : (
        <p className="grid aspect-[1438/900] place-items-center bg-canvas-subtle text-sm text-ink-muted">This clip cannot be shown right now.</p>
      )}
      <div className="flex flex-1 flex-col p-4">
        <p className="text-[15px] leading-snug text-ink">{clip.description}</p>
        <p className="mt-1 text-[13px] text-ink-muted">
          {Math.round(clip.seconds)} seconds · {clip.signed_in ? "Signed in" : "Public page"} · {usedIn(clip.uses)}
        </p>
        <div className="mt-auto pt-3">
          <RunButton action={removeClip.bind(null, brandId, clip.id)} variant="ghost" size="sm" confirm="Stop using this clip in new videos? Videos that already show it stay as they are.">
            Stop using
          </RunButton>
        </div>
      </div>
    </li>
  );
}

/** A character, setting or object that was drawn for a video. */
export function DrawingCard({ drawing }: { drawing: DrawingView }) {
  return (
    <li className="overflow-hidden rounded-xl border border-border bg-canvas-card shadow-subtle">
      {drawing.picture ? (
        // A small picture kept in the database as text, so there is nothing for next/image to load.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={drawing.picture} alt="" className="aspect-[4/5] w-full object-cover" />
      ) : (
        <p className="grid aspect-[4/5] place-items-center bg-canvas-subtle px-4 text-center text-[13px] text-ink-muted">Its picture appears once the video is drawn.</p>
      )}
      <div className="p-3">
        <p className="line-clamp-3 text-sm leading-snug text-ink">{drawing.description}</p>
        <p className="mt-1 text-[13px] text-ink-muted">{usedIn(drawing.uses)}</p>
      </div>
    </li>
  );
}
