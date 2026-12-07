# @lore/style-sdk

Make a style for Lore Studio. Start from `starters/style-starter`.

## Runtime (`@lore/style-sdk`)

What a style imports; it ends up inside the render.

- `defineStylePack({ slug, kind, sets, characters, props?, crowds?, guideMd, referenceFrames?, poses?, faces?, lights?, cameraMoves? })`
  validates the definition (throws `StyleDefinitionError` listing every problem), builds the catalog from the
  ids and descriptions, and returns a StylePack whose `Composition` draws any valid ShotList.
- The stage: floor positions `[x, z]` become a place in the frame (`stagePoint`, `depthScale`). The camera
  framings and moves, the light grades, the transitions, the word-pop captions and the depth sorting are done for
  you (`compose/`). You draw sets, characters, props and crowds.
- `faceParams(id)`, `poseParams(id)`, `useBreath()` give numbers to draw the default faces and poses with.
- `sampleShotLists(...)` makes the 3 sample ShotLists from your catalog; `PackRoot` is the Remotion root used by
  Studio and by the check.

## Tools (`@lore/style-sdk/node`, `@lore/style-sdk/static`)

Never part of a render. `static` needs no browser or bundler (the upload worker uses it on the host).

- `scanPack(files)`: names, sizes, file types against content, dangerous code, outside URLs, allowed packages.
- `safeUnzip(zip)` / `packZip(files)`: zip bombs are refused from the headers before anything is inflated; paths
  that escape the folder are refused; output is deterministic.
- `bundlePack(...)`: esbuild. Only the pack's own files and `react`, `remotion`, `@lore/style-sdk` can be imported.
- `loadPack(...)`: imports the built pack and checks what it exports. **Runs the pack's code.**
- `renderSamples(...)`: Remotion + Chrome stills of the samples; blank, identical or erroring frames fail.
- `checkPack(...)`: all of the above in order, writing `result.json` (parsed with `CheckResultSchema`, never
  trusted) and a contact sheet `index.html`. On the platform this only runs inside the sandbox.

CLI: `lore-style check` and `lore-style pack`.
