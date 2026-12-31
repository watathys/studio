# Cheat sheet

Everything is a function of the time: no state between frames, no `Math.random`. The page is 1080 x 1920 px, x right, y down; angles in radians. `src/films/film/film.ts` is a small finished film in this style: read it once, then
replace all of it. A long film may be several files next to it (`people.ts`, `places.ts`, `shots1.ts`).

## The film

```ts
import raw from './words.json';                       // written by scripts/voice.py
import { voiceClock } from '../../core/voice';
import { playFlat, type FlatShot } from '../../flat/engine';
import { LOOK, type Plate /* and the style's tools */ } from '../../look';
import type { FilmDef } from '../../types';

const { WORDS, W, DURATION } = voiceClock(raw);        // W(i): the start of word i in voice/index.txt
const shots: FlatShot<Plate>[] = [
  { id: 'street: she runs', a: 0, b: W(6), draw(plates, t, s, k) { /* t film seconds, s seconds in this shot, k 0 to 1 */ } },
  { id: 'kitchen: he laughs', a: W(6), b: DURATION, enter: { time: 0.5, x: 540, y: 900 }, draw(plates, t, s) {} },
];
export const film: FilmDef = { id: 'Film', duration: DURATION, words: WORDS, create: (canvas, o) => playFlat(canvas, o, { style: LOOK, shots, words: WORDS }) };
```

The sample makes up its words with `talk`; yours come from the recording, as above. Shots follow each other without gaps; the last `b` is `DURATION`. The captions are made for you.
`enter`: left out is a hard cut, else the style's change over `time` seconds, half of it before `a`. `x, y` is where it starts, `how` which kind, if the style has them.
A plate is a drawing canvas; the style puts them on top of each other in its own way. `mood: (t) => [a, b, c, d]` are four numbers for the style, if it uses them. The blur, paper, grain and light are done for you.

## The pen (`../../flat/pen`)

- Points: `P = [x, y]`. `add sub mul mixP(a, b, k) dist polar(o, angle, r) turn(p, angle, o) dirOf(a, b)`.
- Shapes, all lists of points: `ellipse(x, y, rx, ry, rot)`, `rect(x, y, w, h)`, `curve(pts, closed)` smooth through points, `svg('M0 0 C...')[0]`, `move(pts, dx, dy, s, rot)`, `flipX(pts, x)`, `part(pts, k0, k1)` a piece of a line,
  `resample(pts, n)`, `shaky(pts, px, seed)`.
- Drawing: `fill(c, pts, color, round)`, `line(c, pts, color, width, { round, closed, dash })`, `brush(c, pts, color, (k) => width)` with `swell(max)` or `taper(a, b)`.
- `at(c, x, y, { rot, s, sx, sy }, () => ...)` moves the origin; `inside(c, pts, () => ...)` draws only within a shape; `sheet(w, h, draw)` is a canvas made once (textures).
- Colours: `mixC(a, b, k)`, `alpha(hex, a)`, `down(c, y0, y1, [0, '#..'], [1, '#..'])` from top to bottom, `glowAt(c, x, y, r, [0, ..], [1, ..])` round.
- `joint(a, b, l1, l2, bend)` gives elbow and end of a limb you draw yourself.

## Bodies (`../../flat/rig`)

The style's person takes a `Pose`: `x, y` the feet, `h` the height in px, `face` 1 right, -1 left, `lean` and `nod` forward, `crouch` 0 to 1, `squash` (1).
Hands: `front`, `back` as `[out, up]` in heights from the shoulder ([0.3, 0.2] is up in front, [0.1, -0.35] hangs), or `frontAt`, `backAt`: a place on the page, for a hand on a thing. `elbow` 1 down, -1 up and out. Feet: `footF`, `footB` as `[out, up]`.
`...walk(phase, { stride, lift, swing, arm })`: phase 1 is two steps; move `x` by `stride * 2 * h` in that time. `...GESTURE.cheer` also hips shrug point offer chin fall. `between(poseA, poseB, k)`.
A person function returns `Joints`: `haF haB` hands, `elF` elbows, `neck chest hip knF ftF`, `head` angle: hang a held thing on `haF`, never on a guess. Someone who sits: `crouch`, feet forward, the chair drawn before and the table after them.

## Time and chance (`../../core/util`)

`remap(t, a, b)` 0 to 1, clamped; `lerp`, `clamp01`, `smoothstep(a, b, t)`; eases `easeInOutSine` (calm), `easeOutCubic`, `easeOutBack(k, much)` (past and back), `easeSnap`, `easeOutExpo`. `noise1(t, seed)` smooth, about -1 to 1; `hash1(i)` 0 to 1, fixed; `rng(seed)()`.

## Words and screens

- `lines(c, 'A sentence', x, y, size, maxW, { font, color, weight, shown })` from `../../core/text`: wraps and never runs off; `shown` 0 to 1 types it. Returns the next y.
- `writtenAt(text, x, y, size)` from `../../flat/strokes` are the strokes of handwriting; `written(strokes, k)` the part that is there at k. Draw them with the style's pen.
- `screen(c, { x, y, h, rot }, (c, w, h) => ...)` from `../../flat/screen`: a phone's glass, 540 x 1040 of its own units, so the client's screen keeps its layout at any size. Returns its four corners: draw the case before and the thumb after it.
  A picture from `assets/`: rebuild it with `fill`, `lines` and `rect`; do not load it.
