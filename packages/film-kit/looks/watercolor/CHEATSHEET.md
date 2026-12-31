## The style's own tools (`../../look`)

Plates: `wash` (paint) and `pencil`. Tools that need both take `(c, ink, ...)`. Paint multiplies like real washes; `over: true` covers what is below. The paint fills the page down to y 1900.

- Paint: `wash(c, pts, color, { a, wet, over, round })` (`wet` px: a soft edge instead of a rim), `stroke(c, pts, color, w, { a, over })`, `drops(c, x, y, rx, ry, n, colors, size, { k, over })` leaves, stars, blossom, `pencil(ink, pts, w)`.
- Land: `ridge(y, high, seed, wave, x0, x1)` is the top line of a hill (make it once, outside the shots, wider than the page), `under(top)` the ground below it, `yOn(top, x)` its height at x, `grass(c, top, h, n, color, wind)`, `wood(c, top, every, h, colors)` far trees.
- Sky and water: `sky(c, y, ...colors)` top to bottom, `cloud(c, x, y, w, { a, seed })`, `moon(c, x, y, r)`, `water(c, y0, y1, [light, dark], t)`.
- `tree(c, ink, x, y, h, colors, { sway, seed, bark })` a great old one.
- `soul(c, ink, pose, { coat, hair, hairdo, scarf, hat, skin, long, holds, wind, look })` a person; hairdo bun bob short plait; holds stick lantern. `dog(c, ink, x, y, h, phase, { color, face, up })`.
