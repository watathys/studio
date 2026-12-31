## The style's own tools (`../../look`)

Plates: `room` (surfaces, lit by the lamp), `air` (light in the dust) and `shade` (people and things that stand before it). Metres: `[x, y, z]`, x 0 in the middle, y 0 the floor, z away from us.
Every shot has an `Eye` and a `Lamp`: `e = { at: [0, 1.6, 0], tilt: -0.05, pan: 0, zoom: 1150 }`, `l = { at: [0, 3, 8], reach: 5, power: 1.4, color }`. A smaller `tilt` moves the picture up the page. Move `e` with one long `easeInOutSine`. `reach` is how far the light goes, in metres.

- `see(e, [x, y, z])` gives `{ p, s }`: the place on the page and px a metre there; for anything you draw yourself. `face(room, e, corners, color)` a flat surface; colour it with `under(color, lit(l, middle, normal))`.
- Rooms: `floor(room, e, l, { x0, x1, z0, z1, tile })`, z0 0.7 or less so it reaches the foot of the page; `farWall(room, e, l, { z, high, block, color })`; `shelves(room, e, l, { side, at, from, to, high })` side -1 left, 1 right, 0 the end; `stairs(room, e, l, { x, z, w, n })`;
  `doorway(room, air, e, { x, y, z, w, h, open })`.
- Light: `cone(air, e, l, floorY, radius, a)` under a lamp, `bulb(air, e, l, size)` the lamp itself. Let it flicker a little: power times 0.96 to 1.
- `person(room, shade, e, l, [x, y, z], metres, pose, { coat, hat, hair, sits, rim })` with a `Pose` without x, y, h: coat long short dress; hair none long bun; `rim` the edge of light. Returns its joints on the page.
  `thrown(room, pose in px, { coat, hat, hair }, a)` a shadow on a wall, a 0.4 to 0.65.
- Things: `desk(shade, e, x, y, z, w)`, `chair(shade, e, x, y, z, side)`, `letter(shade, e, l, [x, y, z], turn, size, color, glow)`, `snowOfLetters(room, e, l, t, { n, r, z, high })`, `drift(room, e, l, x, z, r, n)` a heap of letters.
