# Cheat sheet

Everything is a function of the time: no state between frames, no `Math.random`. Centimetres, seconds, radians; x right, y up, z towards us, the back page at z 0. `src/films/film/film.ts` is a small finished film: read it once, then replace all of it.

## The film

```ts
import raw from './words.json';                       // written by scripts/voice.py
import { voiceClock } from '../../core/voice';
import { LOOK, playBook, type Page /* and the tools below */ } from '../../look';
import type { FilmDef } from '../../types';

const { WORDS, W, DURATION } = voiceClock(raw);        // W(i): the start of word i in voice/index.txt
const TOWN: Page = {
  a: -0.88, turn: 1.5, paper: { ground: '#9ccf9f', back: '#a9dbe8' },   // a: when it starts to open. The first one starts before 0, so frame 0 is half open
  ground(c, w, h, u) {}, back(c, w, h, u) {},          // print in px, y down; u is the px of a centimetre
  build(page) {},                                      // stand things on it, once
  live(page, t, s) {},                                 // move them, every frame
};
export const film: FilmDef = { id: 'Film', duration: DURATION, words: WORDS, create: (canvas, o) => playBook(canvas, o, { style: LOOK, words: WORDS, pages: [TOWN], night: () => 0,
  eye: (t) => ({ at: [0, 4, 3.4], far: 44, up: 0.6, round: 0 }) }) };
```

The sample makes up its words with `talk`; yours come from the recording, as above. `eye` is one function for the whole film, so the camera never jumps: add up eased moves. `at` what it looks at, `far` cm away (26 to 55), `up` above the desk, `round` to the
side, `focus` what is sharp, `blur` (1). The captions are made for you.
The pen for prints is `../../flat/pen`: `fill(c, pts, color, round)`, `line(c, pts, color, width, { closed, dash })`, `rect`, `ellipse(x, y, rx, ry)`, `curve`, `down` (top to bottom colours). `lines(c, 'A sentence', x, y, size, maxW, { color })` from `../../core/text` wraps.
`../../core/util`: `remap(t, a, b)` 0 to 1, `lerp`, `easeInOutSine`, `easeOutBack(k, much)`, `noise1(t, seed)`, `hash1(i)`.
