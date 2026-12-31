## The style's own tools (`../../look`)

Plates: `set` (painted, soft) and `cel` (black-lined figures). Colours `BLACK WHITE LIGHT GREY DARK`.

- The beat: `beatAt(t)` beats since the start (138 a minute), `dip(t, lag)` 0 to 1 down and up on every beat, `sway(t, lag)` -1 to 1 over two beats.
- `thing(cel, { x, y, h, w, t, lag, face, faceAt, faceSize, legs, left, right, hands, armsAt, strut, pep }, body)` makes anything alive. x, y: between its feet; h high, 2 w wide. `left`, `right`: where the hands are, `[out, up]` px from the shoulders. `legs` px long (0 none).
  `hands` open fist point. `strut` 1 or -1 walks. `pep` how much it bounces (1). `face: { eyes, mouth, look, talk }`: eyes open happy wide tired wink; mouth grin yell smirk o flat; `talk` 0 to 1.
- A body is a function that draws a black-lined shape standing on (0, 0), up is minus: ready are `potBody(h, w)`, `clockBody(h)`, `toastBody(h, w)`, `eggBody(h, w)`, `cupBody(h, w)`. Your own: `(c) => cel(c, [[-w, 0], [-w, -h], [w, -h], [w, 0]], WHITE)`.
- Parts: `cel(c, pts, color, { round, w })` a shape with its ink line, `mug(c, x, y, s, face)` a face, `glove(c, p, from, r, hand)`, `shoe(c, p, s, side)`.
- The set: `wall(set, floorY, t)`, `windowPane(set, x, y, w, h, t)`, `shelf(set, x, y, w)`, `stove(set, x, y, w, h, t, face)` (its top is y - h), `table(set, y)`, `pan(set, x, y, r)`, `puffs(c, x, y, t, s)` steam, `note(c, x, y, s, rot)` a music note.
