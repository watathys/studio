// The Remotion root for one style: the production composition ("StoryShort", which the render harness calls with a
// ShotList and a hook) and the three sample ShotLists as five hook variants each, for Remotion Studio.
import React from "react";
import { Composition, Folder, type CalculateMetadataFunction } from "remotion";
import { FPS, HEIGHT, HOOK_LETTERS, WIDTH, type HookLetter, type ShotList } from "@lore/shared";
import type { DefinedStylePack } from "../define";
import { sampleShotLists } from "../samples";
import { compositionMetadata } from "./StoryShort";

type Props = { shotList: ShotList; hook: HookLetter; audioUrl?: string };
// Remotion's typing wants a zod-object props type; ours are plain, so Remotion sees them as loose records.
type Loose = Record<string, unknown>;

export const PackRoot: React.FC<{ pack: DefinedStylePack }> = ({ pack }) => {
  const samples = sampleShotLists({ catalog: pack.catalog, heldProps: pack.heldProps, worldProps: pack.worldProps });
  const Component = pack.Composition as unknown as React.FC<Loose>;
  const metadata: CalculateMetadataFunction<Loose> = ({ props }) => {
    const p = props as unknown as Props;
    return compositionMetadata(p.shotList, p.hook);
  };
  return (
    <>
      <Composition
        id="StoryShort" component={Component} width={WIDTH} height={HEIGHT} fps={FPS} durationInFrames={FPS * 30}
        defaultProps={{ shotList: samples[0]!.shotList, hook: "A" } as Loose} calculateMetadata={metadata}
      />
      <Folder name="Samples">
        {samples.map((s) => (
          <Folder key={s.id} name={s.id}>
            {HOOK_LETTERS.map((h) => (
              <Composition
                key={h} id={`${s.id}-${h}`} component={Component} width={WIDTH} height={HEIGHT} fps={FPS}
                durationInFrames={compositionMetadata(s.shotList, h).durationInFrames}
                defaultProps={{ shotList: s.shotList, hook: h } as Loose} calculateMetadata={metadata}
              />
            ))}
          </Folder>
        ))}
      </Folder>
    </>
  );
};
