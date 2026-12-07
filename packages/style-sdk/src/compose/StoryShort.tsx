// <StoryShort>: the style-independent part of a style pack. It lays the shots of one hook variant on a timeline (the
// shared body offset by that hook's length), draws each with the pack's components, adds the captions from the
// voice's words and the voice-over itself. A style only supplies the things that are drawn.
import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Sequence } from "remotion";
import { buildTimeline, captionsFor, type HookLetter, type ShotList } from "@lore/shared";
import type { ResolvedPack } from "../resolve";
import { Captions } from "./Captions";
import { ShotView } from "./ShotView";

export interface StoryShortProps {
  shotList: ShotList;
  /** Which hook variant to render ahead of the shared body. */
  hook: HookLetter;
  /** The voice-over for this hook variant (hook and body already joined). Silent when left out. */
  audioUrl?: string;
  pack: ResolvedPack;
}

export const StoryShort: React.FC<StoryShortProps> = ({ shotList, hook, audioUrl, pack }) => {
  const timeline = useMemo(() => buildTimeline(shotList, hook), [shotList, hook]);
  const words = useMemo(() => captionsFor(shotList, hook), [shotList, hook]);
  return (
    <AbsoluteFill style={{ background: "#0a0c14" }}>
      {timeline.shots.map((placed) => (
        <Sequence key={placed.shot.id} from={placed.a} durationInFrames={Math.max(1, placed.b - placed.a)}>
          <ShotView placed={placed} pack={pack} />
        </Sequence>
      ))}
      {words.length > 0 && <Captions words={words} style={shotList.captionStyle} />}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
};

/** Length and size of the video for Remotion's `calculateMetadata`. */
export function compositionMetadata(shotList: ShotList, hook: HookLetter) {
  return { durationInFrames: Math.max(1, buildTimeline(shotList, hook).totalFrames), fps: shotList.fps, width: shotList.width, height: shotList.height };
}
