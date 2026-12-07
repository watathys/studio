# Lore style starter

A complete, working style ("Paper Lanterns"): 4 sets, 3 characters, 6 props, a crowd, a guide for the planner,
4 reference frames, and a test that renders 3 sample ShotLists. Copy this folder, change the art and the words,
keep the shape.

```
lore-style.json      what the pack is called (slug and kind must match src/pack.tsx)
src/pack.tsx         defineStylePack({...}): the whole style in one place
src/sets/            a set paints the whole 1080x1920 frame; Foreground is drawn in front of the cast
src/characters/      one component draws every person; each character is just a look (colours, hair)
src/props/           world props stand on the floor, held props go in a hand, "both" can do either
src/crowd/           background walkers
src/guide.ts         rules for the planner (how this style is cast, staged and lit)
references/          3-6 finished frames from the style
studio/entry.tsx     `pnpm studio` opens Remotion Studio on the samples
src/pack.test.ts     the tests (see below)
```

## What a StylePack is

The planner (Claude) never sees your code. It reads the **catalog** (every set, character, prop and crowd has an
`id` and a one-line `description`, which `defineStylePack` takes from the things you wrote, so the catalog can
never list something that has no component) and your **guide**, and answers with a ShotList: JSON that names your
ids. Lore Studio then draws that ShotList with your components. Write descriptions like casting notes.

Rules your components follow (the same rules every Lore video follows):

- Animate from `useCurrentFrame()` only. No `Math.random()`, `Date.now()`, timers or CSS animation: frames are
  rendered in parallel and must come out the same every time.
- No network, no remote URLs, no Node APIs. Pictures and fonts live in the repo and are imported.
- Faces stay neutral unless the line gives a reason. Background people are neutral and walk at a normal pace.
- Real brand names may appear as plain lettering on a sign; never a real logo (the upload is scanned for logos).
- Every frame is dense: something behind, something in front.

## Commands

```bash
pnpm studio        # preview the 3 samples with Remotion Studio
pnpm test          # fast checks, then renders the 3 sample ShotLists (about 20 s)
pnpm check         # the full upload check; open .lore-style/check/index.html to see every frame
pnpm zip           # writes paper-lanterns-starter.zip, the file you upload at /creators
```

The rendering test needs Chrome. Remotion downloads its own the first time; set `RENDER_CHROME_PATH` to use one you
have, and `LORE_SKIP_RENDER=1` to skip the render while you work on something else.

## Before you upload

1. Change `slug` and `name` in both `lore-style.json` and `src/pack.tsx`.
2. Replace the art, write your own descriptions and guide.
3. Run `pnpm check` until every line says PASS, then copy 3-6 good frames from
   `.lore-style/check/stills/` into `references/` and list them in `referenceFrames`.
4. `pnpm zip`, then upload the zip at `/creators`. You will need to have applied and accepted the partner terms,
   and you must own the style or have the right to license it.
