# Cheat sheet

Everything is a function of the time: no state between frames, no `Math.random` (use `hash1(i)`, or `chance()` while you build a place). Metres, seconds, radians; x right, y up, z towards us. `src/films/film/film.ts` is a small finished film: read it once, then replace all of it. A long film may be several files next to it (`places.ts`, `shots1.ts`).

## The film

```ts
import raw from './words.json';                       // written by scripts/voice.py
import { voiceClock } from '../../core/voice';
import { LOOK, person, place, playLight, shot, table /* and the tools below */ } from '../../look';
import type { FilmDef } from '../../types';

const { WORDS, W, DURATION } = voiceClock(raw);        // W(i): the start of word i in voice/index.txt
const ROOM = place({ low: 'deep', lowBright: 0, high: 'deep', highBright: 0.012, haze: 0.02, floor: 0 }, (n) => {
  const girl = person({ cloth: 'rose' }); n.add(girl, table()); return { girl };      // built once; what you return, `live` gets
});
const SHOTS = [
  shot(ROOM, { id: 'room: she writes', a: 0, b: W(9),
    live(o, t, s, k, n) { o.girl.pose({ at: [0, 0, -0.6], sit: 0.45, mood: 'glad' }, t); n.lamp(0, [0.4, 0.9, 0], 0.8, 'gold', 0.3); },   // every frame: poses, lamps
    eye: (t, s, k) => ({ from: [0.3 - 0.4 * k, 1.5, 3], at: [0, 1.1, 0] }) }),
];
export const film: FilmDef = { id: 'Film', duration: DURATION, words: WORDS, create: (canvas, o) => playLight(canvas, o, { style: LOOK, shots: SHOTS, words: WORDS }) };
```

The sample makes up its words with `talk`; yours come from the recording, as above. t film seconds, s seconds in this shot, k 0 to 1. Shots follow each other without gaps; the last `b` is `DURATION`. The captions are made for you.
- Air: `low`, `lowBright` the glow on the horizon (0.05), `high`, `highBright` the dark above (0.03), `haze` 0.002 clear, 0.01 usual, 0.02 a room, `floor` the height of the ground, `sea` how high the waves are (1).
- Eye: `from`, `at`, `wide` (30; degrees from top to bottom), `roll`, `focus` metres (default: to `at`), `lens` how soft the rest is (0.012; 0.03 near a face, 0.008 for a wide view).
- `enter`: 'gather' (usual), 'burn' or 'cut'; `long`: how many seconds it takes (0.75). It starts at `a`.
- `n.lamp(i 0 to 9, [x, y, z], power, hue, soft)` for this frame only; `flame(n, i, at, power, t)` the same, but it flickers. `n.ring(i 0 to 3, x, z, t0, high)` a wave ring on the water that began at t0.
- `../../core/util`: `remap(t, a, b)` 0 to 1, `lerp`, `smoothstep(a, b, t)`, `easeInOutSine`, `easeOutCubic`, `keyed(t, [[time, value], ...])`, `noise1(t, seed)`, `hash1(i)`. Points: `plus(a, b, k)`, `mid(a, b, k)`, `minus`.
