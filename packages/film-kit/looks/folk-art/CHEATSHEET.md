## The style's own tools (`../../look`)

One plate: `paint`; what is drawn later lies on top. Colours: `F.night deep red rust gold cream leaf moss sea rose sky skin`. Mirror a half: `for (const m of [1, -1]) at(c, 540, 0, { sx: m }, () => ...)`, x from the middle.

- Page: `board(c, color)` the ground, `frame(c, t, { color })` last of all, `speckle(c, n, y0, y1, color)`, `hill(c, y, h, color)`.
- Ornament: `flower(c, x, y, r, { k, spin, kind, colors })` (daisy rose tulip star; colors are petal, inner, heart), `sprig(c, pts, { k, leaf, w, pairs, berries, color })` grows and returns its tip, `petal(c, x, y, a, l, w, color)`, `comma(c, pts, w, color)`,
  `dots(c, pts, r, color)`, `ring(c, x, y, rx, ry, n, r, color)`, `heart(c, x, y, r, color, k)`.
- `open(t, a, time)` 0 to 1 with a little spring: the way everything arrives.
- `doll(c, x, y, h, { coat, scarf, apron, hair, man, rock, hop, squash, eyes, mouth, look, holds })` a person on (x, y): eyes open shut cross wide; mouth smile o flat grim; holds flower pan pillow egg. Anything else a doll holds: draw it after the doll, against its belly.
- Characters: `rooster(c, x, y, h, { sing, t, flip, eye })`, `dove(c, x, y, s, color, flip, wing)`, `sunFace(c, x, y, r, t, face)`, `moonFace(c, x, y, r, t, face)`, `visage(c, x, y, r, { eyes, mouth, look })` puts a face on anything, `cottage(c, x, y, w, { wall, roof, lit })`.
