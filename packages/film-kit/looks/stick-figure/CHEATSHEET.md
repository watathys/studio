## The style's own tools (`../../look`)

One plate: `ink`. Colours `INK`, `RED`, `PAPER`. Every tool takes `k` (how much is drawn, 0 to 1) and `seed`.

- `pen(c, pts, { w, color, k, from, wild, round, seed })` the line everything is made of. w 6 to 12; `wild` px the hand is off; `from` rubs its start out.
- `blot(c, pts, color, { seed })` a filled shape, a little outside its line; `hatch(c, x, y, w, h, { gap, k })` pen shading in a box.
- `stick(c, pose, { mood, look, hair, skirt, k, seed, w })` a person. Moods plain happy oh worried sad cross asleep; hair none tuft bun long curls cap.
- Things: `balloon(c, x, y, r, end, { k, lean })` (end is where its string goes: `stick(...).haF`), `house(c, x, y, w, h, { k, roof })`, `tree(c, x, y, h)`, `cloud(c, x, y, w)`, `bird(c, x, y, s, flap)`,
  `cat(c, x, y, h, { look, tail, blink, mouth })`, `burst(c, x, y, r, k)` a puff of lines, k is its life.
