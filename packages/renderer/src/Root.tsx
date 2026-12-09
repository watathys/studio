// Remotion Studio entry. Open it with `pnpm --filter @lore/renderer studio`.
//  - "StoryShort": the production composition the render worker calls (input props: shotList, hook, audioUrl). It
//    draws the list in the style it was planned in (`shotList.style`, Lantern Pro when absent): see styles.ts.
//  - Folders "Samples / <name>": three sample ShotLists x five hooks (A-E), to check the look by eye.
import React from "react";
import { Composition, Folder } from "remotion";
import type { CalculateMetadataFunction } from "remotion";
import { FPS, HEIGHT, WIDTH, type HookLetter, type ShotList } from "@lore/shared";
import { styleFor } from "./styles";
import { HOOKS } from "./samples/build";
import { SAMPLES, konbiniStory } from "./samples";
import { buildTimeline } from "./timeline";

export { FPS, HEIGHT, WIDTH };

type Props = { shotList: ShotList; hook: HookLetter; audioUrl?: string };

const StyledShort: React.FC<Props> = ({ shotList, hook, audioUrl }) => {
  const { Composition: Draw } = styleFor(shotList.style);
  return <Draw shotList={shotList} hook={hook} {...(audioUrl ? { audioUrl } : {})} />;
};

// Remotion's typing wants a zod-object props type; our props are plain, so the studio sees them as loose records.
type Loose = Record<string, unknown>;
const Component = StyledShort as unknown as React.FC<Loose>;
const metadata: CalculateMetadataFunction<Loose> = ({ props }) => {
  const p = props as unknown as Props;
  return { durationInFrames: Math.max(1, buildTimeline(p.shotList, p.hook).totalFrames), fps: p.shotList.fps, width: p.shotList.width, height: p.shotList.height };
};
const defaults = (shotList: ShotList, hook: HookLetter): Loose => ({ shotList, hook });

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="StoryShort" component={Component} width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={FPS * 30}
      defaultProps={defaults(konbiniStory, "A")} calculateMetadata={metadata}
    />
    <Folder name="Samples">
      {SAMPLES.map((s) => (
        <Folder key={s.id} name={s.id}>
          {HOOKS.map((h) => (
            <Composition
              key={h} id={`${s.id}-${h}`} component={Component} width={WIDTH} height={HEIGHT} fps={FPS}
              durationInFrames={buildTimeline(s.shotList, h).totalFrames}
              defaultProps={defaults(s.shotList, h)} calculateMetadata={metadata}
            />
          ))}
        </Folder>
      ))}
    </Folder>
  </>
);
