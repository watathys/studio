// Remotion Studio entry. Open it with `pnpm --filter @lore/renderer studio`.
//  - "StoryShort": the production composition the render worker calls (input props: shotList, hook, audioUrl, and
//    footageUrls when shots show film of a website). It
//    draws the list in the style it was planned in (`shotList.style`, Lantern Pro when absent): see styles.ts.
//  - Folders "Samples / <name>": three sample ShotLists x five hooks (A-E), to check the look by eye.
import React, { useMemo } from "react";
import { Composition, Folder } from "remotion";
import type { CalculateMetadataFunction } from "remotion";
import { FPS, HEIGHT, SPEC_AD_STYLE, WIDTH, type HookLetter, type ShotList } from "@lore/shared";
import { FootageLayer, sceneBehind, type FootageUrls } from "./footage/FootageLayer";
import { styleFor } from "./styles";
import { HOOKS } from "./samples/build";
import { SAMPLES, konbiniStory } from "./samples";
import { buildTimeline, picturesPerFrame } from "./timeline";

export { FPS, HEIGHT, WIDTH };

type Props = { shotList: ShotList; hook: HookLetter; audioUrl?: string; footageUrls?: FootageUrls };

const StyledShort: React.FC<Props> = ({ shotList, hook, audioUrl, footageUrls }) => {
  const { Composition: Draw } = styleFor(shotList.style);
  const scene = useMemo(() => sceneBehind(shotList), [shotList]);
  // A spec ad plays the film on its own tilted screen, not on the card that lies over the animated styles.
  if (shotList.style === SPEC_AD_STYLE) return <Draw shotList={shotList} hook={hook} footageUrls={footageUrls} {...(audioUrl ? { audioUrl } : {})} />;
  return (
    <>
      <Draw shotList={scene} hook={hook} {...(audioUrl ? { audioUrl } : {})} />
      <FootageLayer shotList={shotList} hook={hook} urls={footageUrls} />
    </>
  );
};

// Remotion's typing wants a zod-object props type; our props are plain, so the studio sees them as loose records.
type Loose = Record<string, unknown>;
const Component = StyledShort as unknown as React.FC<Loose>;
const metadata: CalculateMetadataFunction<Loose> = ({ props }) => {
  const p = props as unknown as Props;
  const n = picturesPerFrame(p.shotList);
  return { durationInFrames: Math.max(1, buildTimeline(p.shotList, p.hook).totalFrames * n), fps: p.shotList.fps * n, width: p.shotList.width, height: p.shotList.height };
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
