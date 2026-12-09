# Ink Mill

A Lore Studio style ([`@lore/style-sdk`](../../packages/style-sdk)): a lamp-lit flour mill at night and a dusk
village lane, ink-line figures, warm practical light, a camera that never stops.

Its look is **inspired by** the aesthetic described in
[`reference/skill/style-short`](../../reference/skill/style-short) (flat cartoon characters, painted sets, ink
outlines, a flying camera — and that skill's own worked example is a mill story, "Why flour mills banned
lanterns"). Nothing is copied: no code, art, footage or lines from that repo. Everything here is drawn fresh with
Lore Studio's own `@lore/style-sdk` (plain React + SVG, not three.js), per the project's golden rule.

## Commands

```bash
pnpm install        # from the repo root, once styles/* is added to the workspace
pnpm studio          # preview the 3 samples with Remotion Studio
pnpm test            # fast checks, then renders the 3 sample ShotLists
pnpm check           # the full upload check (same one the creator pipeline runs)
```

## Status

This pack is real and self-contained (passes `pnpm test` / `lore-style check` the same way a creator's upload
would). It is **not yet wired into live rendering**: today the production render worker
(`workers/render/src/render/remotion.ts`) always bundles and serves the built-in `packages/renderer` root, which
is hardcoded to the native "Lantern Pro" style (see `packages/renderer/src/Root.tsx`,
`packages/renderer/src/index.ts`). Dev-seeding or shipping a second *live, renderable* style — this one or a
creator's — needs the render worker to pick a bundle/composition per style (kind `2d` → a style-sdk pack via
`@lore/style-sdk/node`'s `bundlePack`/`loadPack`; kind `3d` → the native engine), which doesn't exist yet. That's
the natural next milestone.
