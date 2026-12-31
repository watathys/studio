## The style's own tools (`../../look`)

Colours: `PAPER.cream white red coral mustard butter leaf moss mint sky blue navy pink plum ...` or any hex. Everything returns a group: `page.add(place(thing, x, y, z, turn))`. Name what moves: `o.name = 'boat'`, then `page.getObjectByName('boat')!` in `live`.

- Paper: `cut(pts, { paper, print, shine, fold, bend, thick })` a piece from an outline in cm (y UP), looking at us; `print(c, w, h, u)` draws on it, `shine` what glows (on black). `glue(on, piece, x, y, z)` onto another. `box(w, h, d, { front, side, top, paper, shine })`, `roll(r0, r1, h, color, { pleats })`,
  `rosette(r, color, { second, heart, folds })`, `thread(x, y0, y1, z)`, `hang(piece, x, y, z)` from the top of the page. Outlines: `oval(r, ry)`, `scallop(x0, x1, (k) => y, y0, bumps, r)`.
- Town: `house(w, h, d, { wall, roof, door, floors, lit, sign })`, `tower(w, h, { clock })`, `tree(h, 'round' | 'pine', color)`, `bush(w)`, `cloud(w)`, `sun(r)` (its child 'fan' turns), `bunting(x0, x1, y)`, `fencing(w)`, `ridge(w, (k) => height, paper)` hills or crowds, `lantern(power)` a warm light for the night.
- Sea: `waves(w, h, color, n)` rows at different z, `boat(l, { hull, sail })`, `whale(l)`, `lighthouse(h)`, `gull(s)` with `flap(gull, t)`.
- People: `folk(h, { coat, hair, skin, style, dress, mood, beard, scarf })` h 1.2 to 2; style short long bun bald hat; mood glad oh flat asleep. In `live`: `walked(o, steps, h)` with a moving `position.x`, `wave(o, t)`, `cheer(o, t)`; arms are the children 'armL' and 'armR'.
