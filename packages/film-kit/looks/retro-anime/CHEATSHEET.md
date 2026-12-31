## The style's own tools (`../../look`)

Plates: `bg` (painted), `cel` (people and things with a line) and `glow` (light that blooms). Tools for people and trains take `(cel, glow, ...)`, so nothing shines through them. `d = onThrees(t)` is the time for people, `t` for everything else.

- `hero(cel, glow, pose, face, clothes)` a whole person, h 700 to 1500; `bust(cel, glow, x, y, s, face, clothes, { tilt, face })` head and shoulders, (x, y) between the eyes, s 1 is a head of 400; `head(cel, glow, face)` alone at (0, 0).
  Face: `skin` (`TONES.skin tan brown`), `hair` wild long short bob spiky tail bald bun, `hairTone` (`HAIR.navy red black blond brown ...`), `iris: [dark, light]`, `open`, `happy`, `look`, `brow` calm fierce sad up, `mouth` calm smile grin open shout grit small, `shine blush tear sweat` 0 to 1, `man old glasses`, `t: d`, `wind`.
  Clothes: `coat stripe shirt legs shoes scarf skirt gloves` (each a tone), `long`. `RACER` is the sample's: make your own.
- `...run(phase)` and `y - bounce(phase) * h` run; walk with `walk` from the rig.
- Drawing: `cel(c, pts, tone, { shade: [pts], light: [pts] })`, `ink(c, pts, w)`, `limb(c, pts, w0, w1, tone)`, `lock(pts, w)` hair, `ribbon(c, streamer(from, angle, length, t), w0, w1, tone)` cloth in the wind. Something in front of a light: `front(cel, glow, (g) => ...)`.
- Places: `sky(bg, 'sunset' | 'dusk' | 'night' | 'day', horizonY)`, `sun(bg, glow, x, y, r, t)`, `cloud(bg, x, y, w, { seed, lit })`, `bands(bg, y, n, color)`, `skyline(bg, glow, y, { high, w, color, dx, lights })`, `wires(bg, y, { dx })`, `viaduct(cel, glow, y, { dx })`,
  `train(cel, glow, noseX, y, h, { cars })`, `road(cel, y, dx)`, `fence(cel, glow, y, dx)`. `dx` pans: far 0.1, near 1 times the speed.
- Effects: `streaks(c, t, { angle, colors, n })`, `burst(glow, x, y, r, drawing)`, `panel([bg, cel, glow], y0, y1, slant, k, fromX, () => ...)`, `gleam(glow, x, y, r, k)`, `drift(cel, t, { n, color, vx, vy })` petals or sparks.
