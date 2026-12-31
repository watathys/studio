# Cheat sheet

All you need to know about the machinery. `src/films/film/` holds a small working sample (`world.ts`, `film.ts`) and `audio/film_audio.py`
its sound: read those three, then replace every place, person, shot and sound in them. The engine's own files are long: `grep` one for
the name you need, do not read it through. `example/` is a whole finished film; open a part of it only when you are stuck.

Metres, seconds, radians. In a place x is right, y is up, and the camera stands at +z and looks towards -z.

## The film (`engine/stage`, `engine/camera`)

- `voiceClock(words)` gives `W(i)`, the start of word i (`voice/index.txt`), and `DURATION`. Time every shot and action with `W(i)`.
- `Film<Who, Made>(canvas, o, { places, cast, world, rest, shots })` plays it. `rest(world)` puts every moving prop away at the start of each shot; `act` brings back what it needs.
- A shot: `{ id: 'kitchen: he sniffs it', a, b, look, cam, act }`, in order, no gaps, the last `b` is `DURATION`. Also: `aperture` (blur behind: 1.5 to 3 for people, 0.5 to 0.8 for close pictures), `hand` (camera shake, 0.8 to 1),
  `dissolve: true` (9 frames: time passes; a calm film gives it seconds: `dissolve: 0.7`; left out it is a hard cut), `focus: (t) => distance`, `grade: (t) => ({ exposure: 0.9 })`, `keepMove: true` (the camera exactly as written).
- `cam: (t) => ({ pos, tgt, fov })`. Moves: `orbit(t, a, b, centre, radius, deg0, deg1, h0, h1)` is a `pos`; `glide(a, b, pos0, pos1, tgt0, tgt1, fov)` and `keyPath([{ t, pos, tgt, fov }, ...])` are whole cameras.
  `joinAt(L, 'start of an id', time)` makes that shot and the next one take.
- The no-zoom rule runs by itself: a camera 1 to 2.6 m away is moved back to 2.6 m, and it never comes closer. For a close picture stay under 1 m.
- `ease(t, start, seconds)` 0 to 1; `hop(t, start, seconds, height)`; `lerp`, `remap(t, a, b)`, `easeInOutSine` in `engine/util`. Everything is a function of `t`: no state between frames, no `Math.random`.

## People (`engine/cast`)

`CastSpec`: `body` (coat), `shirt`, `hat` none flatcap tophat cap beanie, `hatColor`, `hair` (colour), `hairStyle` tuft swoop mop spiky side bald curly bun, `bob: true` (always blonde), `height`, `belly` 0 to 1, `headW` `headH` 0.8 to 1.4,
`headShape` round egg bean square pear, `eyeGap` (40), `eyeScale` (1), `skin`, `sleeve`, `trousers`, `shoes`, `glasses` (colour), `mustache` `mustacheColor`, `apron`, `scarf`, `tie`, `blush`, `ears`, `num`, `seed`.

`f.put(who, feet, { face, ... })` every frame. Pose: `face` neutral smile laugh shock worried angry determined smug smirk sleepy blow; `turn` -1 to 1 (head), `look` -1 to 1 (pupils), `tilt`, `lean`, `bob` (px), `blink`, `squash` (1),
`talk` 1 to 4 (mouth, only when quoted), `emanata` 0 to 1 (shock lines), `walk` (steps: distance / 0.9), `crown` (paper crown, a colour), `roll`, `flip`.
`arms` down hips point up cross belly flail shrug raise hold offer cough fan reach; `armsFrom` with `armsK` 0 to 1 eases from one to another; `phase` moves the ones that swing.

**A body of height h**: crown h, middle of the face 0.82 h, chin 0.64 h, shoulders 0.6 h up and 0.09 h out, hips 0.39 h. An arm reaches 0.3 h from its shoulder. The head is big: about 0.36 h wide.

**Holding.** `hands: { l, r }` are points in the world: l is the arm on the left of the frame. That arm becomes a 3D arm with its fist exactly there. So: place the prop, then the hands from the prop's own position, in the same line of thinking.
A plain fist is right for a cup, a pen, a spoon. **A phone, card, letter or photo always goes in `f.grip` or `f.bigHand`**: a round fist stuck on it looks like a ball. A hand on a thing's edge sits 0.03 to 0.06 in front of it (z), or behind it with fingers over the edge. Keep it within reach, or the arm stretches.
- `hands: { r: f.grip('ann', f.world.phone, 1) }`: a phone or card in a fist, fingers round its right edge (-1: left).
- `f.bigHand('ann', f.world.phone, [x, y, z])`: a close picture of a phone, the thumb's tip at that point of the glass (half its width is 0.092, half its height 0.17), z 0.02 touching. No person in the shot.
- More: `const l = f.limbs.of(f.cast.ann)`, then `l.arm(shoulder, elbow, hand, r)`, `l.mitt(palm, along, thumbOver, r)`, `l.capped([p, q, s], r)` a finger, `l.ball`, `l.shoe`. `f.cast.ann.at(px, py)` is a point on the drawing (512 x 1024, x from the middle, feet at 1000).

**Sitting.** Feet at y = seat height + 0.12 - 0.39 h (about -0.05 for a chair of 0.46). Behind a table with a front panel that is all. In the open add `seat: { fwd: 0.35, floor: 0 }`: 3D legs, thighs `fwd` towards the camera; `kick` 0 to 1 swings them.
**Behind a table means behind its back edge.** Work it out before you place anyone: a top 0.8 deep at z 0.1 runs from z -0.3 to 0.5, so people sit or stand at z -0.35 or less, in every shot at that table, the close ones too. Never move a person forward to make them bigger: move the camera closer. The render prints `[clash] dad stands inside the table ...` when you get it wrong, and the final check sends the film back. In a car, a boat or a bath: `within: true`.
Stand people at least 0.3 m behind the thing in front of them and 0.4 m in front of a wall or a chair's back.

**Animals and creatures**: a card of your own: a canvas (twice its size) through `inked(canvas.getContext('2d')!)`, each shape filled, then stroked in `PEOPLE.ink` (`engine/people`), on a plane that faces the camera. See `class Actor` in `cast.ts` for the
two materials (`normalMaterial` with alpha 0.98). Give each a few modes (sit, lie, walk) and a head that moves by itself.

## Places (`engine/set`, `engine/paint`)

- `places(['kitchen', 'street'], ['street'])` (all, outside ones) gives `P.at('kitchen')(x, y, z)`: a world point. Build with `group(ctx, 'kitchen')`, in the place's own metres. Props that move between places go in `ctx.root` and are set with world points.
- `floor(g, w, d, mat, x, z)`, `walls(g, mat, { width: 5.2, height: 3.3, back: -2.3, panel, rail, ceiling })`, `windowAt(g, windowTex('morning' | 'night' | 'street' | 'city', seed), w, h, x, y, wallZ, bright, frame, curtain)`,
  `picture(g, w, h, (c, W, H) => {...}, x, y, wallZ, frame, tilt)`, `box(w, h, d, mat, g, x, y, z)`, `mesh(geometry, mat, g, x, y, z)`, `grp(g, x, y, z)`, `noShadow(o)`.
- Materials: `paint(kind, { base, seed, grime, rotate, scale })` with kind wood boards brick stone plaster tiles cobbles slabs asphalt concrete felt burlap grass; `wallpaper(base, ink, seed, 'leaf' | 'stripe' | 'dot')`; `wood(colour, seed)`; `std(colour, roughness, metal, glow colour, glow)`.
- Dressing: `jars(g, x, y, z, length)`, `books(...)`, `rug(g, x, z, w, d, seed, a, b)`, `pottedPlant(g, x, z, size, y)`, `pendant(g, x, ceiling, z, cord, colour)`, `bareBulb`, `ironLantern`, `lantern`, `bulbString(g, from, to, n, sag, mat)`, `crate`, `sack`, `car`, `bike`,
  `sign(w, h, draw, g, x, y, z, ry, px, glow)`, `live(...)` a sign that changes, `text(c, s, x, y, size, colour, maxWidth)` fitted lettering. `shafts` + `shaftMaterial`: a sunbeam (push it to `ctx.shafts`, then `shafts: 0.6` in the look).
- `ctx.light(place, colour, strength 4 to 9, x, y, z, reach)`: at most 9 a place, 3 or 4 is usual. It returns the lamp: `lamp.k = 0` in an `act` switches it off for that shot.
- The look of a place: `P.room('den', {...})` lamp-lit evening, `P.day(...)` sun, `P.out(...)` blue night. Change `lamp` (0.55), `key` (the big soft light), `hemi` (shade), `tint`, `motes`, `bloom`, `grade: { exposure, sat }`, `shadow: [x, z, half width]`.
- Things to hold (`engine/props`): `Phone(root, (c, k) => draw, case)` with `.set(p, [rx, ry, rz], size, k)`, its screen `SCR` 540 x 1040; `Book(root, colour, leftTex, rightTex, title, flipTex)` with `.set(spine, rot, size, open 0 to 1, turn 0 to 1)` and `.mid(middle, rot, size)` for a shut one;
  `liveTex(w, h, (c, k) => draw)` a page or screen that changes, `paper(c, w, h)`, `pen(c, words, x, y, size)` one handwritten line;
  `lines(c, words, x, y, size, maxW, { color, font, weight, shown })` wraps text so that it cannot run off the page (screen: x 40, maxW 460), `shown` 0 to 1 types it, returns the next y: use it for every sentence on a screen or page; `plate`, `fork`, `mug`, `chair(g, x, z, colour, back height, ry)`, `tableLamp`; `Puffs(root, n, seed, colour)` with `.set(p, age, life, spread, strength)`: dust or steam.
  Snow, flour, sparks and flames: `engine/fx2`; rain, smoke, embers: `engine/vfx`.
- A room then and now: one place, two groups with `visible` switched in the `act`.
