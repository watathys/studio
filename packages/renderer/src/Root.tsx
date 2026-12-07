// Remotion Studio entry. Open it with `pnpm --filter @lore/renderer studio`.
//  - "StoryShort": the production composition the render worker calls (input props: shotList, hook, audioUrl).
//  - Folders "Samples / <name>": three sample ShotLists x five hooks (A-E), to check the look by eye.
import React from "react";
import { Composition, Folder } from "remotion";
import type { CalculateMetadataFunction } from "remotion";
import { FPS, HEIGHT, WIDTH, type HookLetter, type ShotList } from "@lore/shared";
import { StoryShort } from "./StoryShort";
import { lanternPro } from "./lantern-pro";
import { HOOKS } from "./samples/build";
import { SAMPLES, konbiniStory } from "./samples";
import { buildTimeline } from "./timeline";

export { FPS, HEIGHT, WIDTH };

type Props = { shotList: ShotList; hook: HookLetter; audioUrl?: string };

const LanternShort: React.FC<Props> = ({ shotList, hook, audioUrl }) => (
  <StoryShort shotList={shotList} hook={hook} pack={lanternPro} {...(audioUrl ? { audioUrl } : {})} />
);

// Remotion's typing wants a zod-object props type; our props are plain, so the studio sees them as loose records.
type Loose = Record<string, unknown>;
const Component = LanternShort as unknown as React.FC<Loose>;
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
