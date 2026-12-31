## The style's own tools (`../../look`)

Plates: `flat` (coloured shapes) and `key` (the black plate: thin lines, eyes, letters). Tools with `(c, k, ...)` take both. Colours: `C.cream ink tomato mustard teal sky olive pink brown blue`.

- `snap(t, a, time)` 0 to 1 with a hop past the end: everything moves with it. `t` here is s or t, `a` when it starts.
- `ground(c, color, low, y, slant)` the page, with a second colour from y down; `disc(c, x, y, r, color)`; `burst(c, x, y, r, color, { n, rot, k, w })` a star of rays.
- `folk(c, k, pose, { suit, trousers, skin, shape, hat, hair, hairdo, tie, eyes, mouth, holds, legs })` a person: shape wedge bell pillar; hairdo side beehive none; eyes open shut wide up; mouth line smile o grim; `holds: 'case'`; `legs` 0.3 short to 0.7 absurd.
- `clockFace(c, k, x, y, r, hour, { face, mark })`, `town(c, k, y, colors, { x, h, n })`, `leafTree(c, k, x, y, h, color, lean)`, `talker(c, k, x, y, w, color, open, { s, tail })` a box that talks: a meeting, a phone, a boss.
- New things: two or three `fill` shapes on `flat` with straight edges, one thin `line` or a few dots on `key`.
