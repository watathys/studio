## The style's own tools (`../../look`)

Plates: `color` and `key` (the carved lines), taken as `(c, k, ...)`. Draw from far to near. **Everything that stands in front of something goes through `cut` or `cover`**: they hide the lines behind it, a plain `fill` does not.
Colours: `INK INDIGO BLUE PALE RED OCHRE PINE SKIN SNOW ROSE GREY`.

- `cut(c, k, pts, color, { w, round })` a shape with its carved line; `cover(c, k, pts, color)` the shape alone; `knife(k, pts, w, color)` one line, thick in the middle; `bokashi(c, y0, y1, color, clear)` a colour wiped away.
- Nature: `mist(c, k, x, y, w)`, `mountain(c, k, x, y, w, h, color)` (x, y the middle of its foot), `rain(k, t)`, `pine(c, k, x, y, s, flip)`.
- Sea: `swellLine(c, k, y, high, wave, t, [dark, light])` one row of water, from far to near; `greatWave(c, k, x, y, s, curl, t, flip)`; `boat(c, k, x, y, s, tilt, (c, k) => crew)` ((0, 0) is its floor); `fish(c, k, x, y, s, rot, bend, { eye, flip })`; `splash(c, k, x, y, s, a)`.
- `robed(c, k, pose, { cloth, sash, print, printColor, hat, long, eyes, mouth, legs })` a person: print plain stripe check dots; hat straw band topknot bun hood; eyes calm wide shut cross; mouth line open smile; `legs: false` sits behind something. What a hand holds: draw it at `haF`.
