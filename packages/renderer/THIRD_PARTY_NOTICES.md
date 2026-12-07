# Third-party notices

`packages/renderer` contains the render engine of the `lantern-pro` style. Its lineage and licences:

## claude-animated-shorts (MIT)

The 3D-world + 2D-card-character approach, the ink pass, the lens blur, the grade, the camera moves and the captions
come from the engine lineage that starts at **claude-animated-shorts** by **Mr omi**
(<https://github.com/mromidev/claude-animated-shorts>, commit `e3b817b`), released under the MIT licence.

```
MIT License

Copyright (c) 2026 Mr omi

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The same text is in [`LICENSE`](./LICENSE). Keep it, and the "Ported from the Lantern Pro engine" header at the top of
every file under `src/engine/` and `src/kits/`, whenever those files are copied or modified.

## Lantern Pro engine (the author's own work)

`src/engine/` and `src/kits/` are ported, with type fixes only, from the author's Lantern Pro engine
(`templates/lantern-pro`: `puppet.ts`, `perform.ts`, `rig.ts`, `moves.ts`, `ink.ts`, `lensblur.ts`, `grade.ts`, the set kits).
Behaviour changes are limited to: `Arm.len` and `Pose.noLegs` in `puppet.ts` (the leg-shake kit), and strict-TypeScript casts.

## Montserrat (SIL Open Font License 1.1)

`public/fonts/caption-800.woff2` is Montserrat ExtraBold, used for captions so renders never need the network.
Licence text: [`public/fonts/OFL-montserrat.txt`](./public/fonts/OFL-montserrat.txt).

## Runtime dependencies

Remotion (see <https://www.remotion.dev/license>: a company licence is required for commercial use by teams of more than three),
three.js (MIT), @react-three/fiber (MIT), @react-three/postprocessing (MIT), postprocessing (Zlib).
