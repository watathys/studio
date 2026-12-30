// Film of a client's website, played on a card over the scene of the shots that have it. It lies over every style the
// same way: the scene stays visible around it, the captions stay below it.
import React from "react";
import { AbsoluteFill, Freeze, OffthreadVideo, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { Footage, HookLetter, ShotList } from "@lore/shared";
import { buildTimeline } from "../timeline";
import { cardFor, clipTime, lookAt, pointerAt, type Card } from "./motion";

/** Where each clip can be read: its path in the bucket to a signed address. The render worker passes these. */
export type FootageUrls = Readonly<Record<string, string>>;

const INK = "#0f172a";
const ACCENT = "#7c3aed";
const LEAVE_FRAMES = 9;

const PointerMark: React.FC<{ x: number; y: number; press: number | null }> = ({ x, y, press }) => (
  <>
    {press === null ? null : (
      <div style={{ position: "absolute", left: x - 80, top: y - 80, width: 160, height: 160, borderRadius: 999, border: `8px solid ${ACCENT}`, transform: `scale(${0.2 + 0.8 * (1 - (1 - press) ** 3)})`, opacity: 1 - press }} />
    )}
    <svg width={84} height={84} viewBox="0 0 24 24" style={{ position: "absolute", left: x - 14, top: y - 8, transformOrigin: "14px 8px", transform: `scale(${press !== null && press < 0.3 ? 0.85 : 1})`, filter: "drop-shadow(0 6px 10px rgba(15,23,42,.35))" }}>
      <path d="M4 2.3 L4 19.2 L8.4 15.1 L11.2 21.6 L14.2 20.3 L11.4 13.9 L17.4 13.6 Z" fill={INK} stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  </>
);

const Clip: React.FC<{ footage: Footage; url: string; card: Card; frames: number }> = ({ footage, url, card, frames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = clipTime(footage, frame, fps);
  const look = lookAt(footage, t, card.width / card.height);
  const scale = card.height / look.shown;
  const [left, top] = [look.cx - (look.shown * card.width) / card.height / 2, look.cy - look.shown / 2];
  const pointer = pointerAt(footage, t);

  const bottom = card.top + card.height;
  const enter = footage.enters ? spring({ frame, fps, config: { damping: 22, stiffness: 110 } }) : 1;
  const out = footage.leaves ? Math.max(0, (frame - (frames - LEAVE_FRAMES)) / LEAVE_FRAMES) ** 2 : 0;
  // Past the clip's end its last picture stays.
  const last = Math.max(0, Math.floor(((footage.seconds - footage.from - 1 / fps) / footage.rate) * fps));

  return (
    <AbsoluteFill>
      {/* Gone before the captions start: those are part of the scene underneath. */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: bottom + 40, background: "linear-gradient(rgba(15,23,42,.42) 82%, rgba(15,23,42,0))", opacity: enter * (1 - out) }} />
      <div
        style={{
          position: "absolute", ...card, overflow: "hidden", borderRadius: 44, background: "#fff",
          boxShadow: "0 44px 90px rgba(15,23,42,.38), 0 6px 18px rgba(15,23,42,.16), 0 0 0 3px rgba(255,255,255,.9)",
          transform: `translateY(${(1 - enter) * 420 - out * 90}px) scale(${1 - (1 - enter) * 0.06 - out * 0.05})`,
          opacity: Math.min(1, enter * 1.6) * (1 - out),
        }}
      >
        <div style={{ position: "absolute", left: 0, top: 0, width: footage.width, height: footage.height, transformOrigin: "0 0", transform: `scale(${scale}) translate(${-left}px, ${-top}px)` }}>
          <Freeze frame={Math.min(frame, last)}>
            <OffthreadVideo src={url} muted trimBefore={Math.round(footage.from * fps)} playbackRate={footage.rate} style={{ width: footage.width, height: footage.height, maxWidth: "none" }} />
          </Freeze>
        </div>
        {pointer ? <PointerMark x={(pointer.x - left) * scale} y={(pointer.y - top) * scale} press={pointer.press} /> : null}
      </div>
    </AbsoluteFill>
  );
};

/** The same list for the style to draw, without the words that would lie half behind the card. */
export const sceneBehind = (list: ShotList): ShotList =>
  list.shots.some((s) => s.footage) ? { ...list, shots: list.shots.map((s) => (s.footage ? { ...s, text: undefined } : s)) } : list;

export const FootageLayer: React.FC<{ shotList: ShotList; hook: HookLetter; urls?: FootageUrls }> = ({ shotList, hook, urls }) => {
  const card = cardFor(shotList, shotList.captionStyle?.y);
  return (
    <>
      {buildTimeline(shotList, hook).shots.map(({ shot, a, b }) => {
        if (!shot.footage) return null;
        const url = urls?.[shot.footage.path];
        // Drawing the shot without it would only show later, in the finished video.
        if (!url) throw new Error(`shot ${shot.id} shows the website, but its clip ${shot.footage.path} was not passed to the renderer`);
        return (
          <Sequence key={shot.id} from={a} durationInFrames={Math.max(1, b - a)} layout="none">
            <Clip footage={shot.footage} url={url} card={card} frames={b - a} />
          </Sequence>
        );
      })}
    </>
  );
};
