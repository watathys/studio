# Cheat sheet

Everything is a function of the time: no state between frames, no `Math.random`. Metres, seconds, radians; x right, y up, z towards us, 0, 0, 0 the middle of the place on the ground. `src/films/film/film.ts` is a small finished film: read it once, then replace all of it.

## The film

```ts
import raw from './words.json';                       // written by scripts/voice.py
import { voiceClock } from '../../core/voice';
import { LOOK, playValley, ROOM, type Folk, type Place, type Shot /* and the tools below */ } from '../../look';
import type { FilmDef } from '../../types';

const { WORDS, W, DURATION } = voiceClock(raw);        // W(i): the start of word i in voice/index.txt
const MILL: Place = { seed: 4, path: { x: 1.3, turn: 0.42, w: 2 }, build(l) { /* put things in it, once */ l.woods(); } };
const shots: Shot[] = [
  { a: 0, place: 0, at: [0, 1, -1.4], span: 11, move: 'push' },
  { a: W(6) - 0.6, place: 0, at: [0.4, 0.95, 0.8], span: 5, up: 0.52, move: 'orbit' },
];
export const film: FilmDef = { id: 'Film', duration: DURATION, words: WORDS, create: (canvas, o) =>
  playValley(canvas, o, { style: LOOK, words: WORDS, places: [MILL], shots, seasons: [[0, 'autumn'], [W(6), 'winter', 1.5]], pace: 'calm', birds: [W(20)] }) };
```

The sample makes up its words with `talk`; yours come from the recording, as above. The captions are made for you.

- **A place**: `seed` other grass and trees; `path` crosses the middle at `x`, `turn` 0 runs away from us, 1.5 across the picture, `w` wide; `floor: ROOM` for a room (no path); `feet` the z people stand on (0.8), the grass before it stays low; `lamp: [x, y, z]` burns in november and at night. Put places that follow each other in the story next to each other in the list.
- **A shot**: `a` the second the camera leaves for it; `place`, `at` what it looks at; `span` how many metres high the picture is: 12 a valley, 8 a place, 5 two people, 3.5 one person, 2.4 a thing in a hand; `up` 0.35 low, 0.6 usual, 0.9 steep; `round` from which side (0.2); `move` push, pull_out, crane_down, crane_up, tilt_reveal, orbit, track, swoop, punch_in, and `much` 0 to 1; `glide` the seconds the swing takes. Calm: push, orbit, pull_out, track. swoop and punch_in only in a lively film.
- **Seasons**: `[second, name, seconds it takes]`: spring, summer, autumn, november (brown and grey), winter, night (snow, dark, lamps). **Pace**: calm, steady or lively: how much the camera moves.

Every number in a film is a second of the film, so use `W(i)` for all of them. For your own drawings in `.picture(...)`: the pen is `../../flat/pen`: `fill(c, pts, color, round)`, `line(c, pts, color, width)`, `rect`, `ellipse(x, y, rx, ry)`; `lines(c, 'A sentence', x, y, size, maxW, { color })` from `../../core/text` wraps. A real photograph or screenshot: `import shot from './shot.png'; pictures({ shot });` at the top of a file, then `c.drawImage(picture('shot'), 0, 0, w, h)` (`../../core/pictures`).
