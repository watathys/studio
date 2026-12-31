## Sound (`audio/track.py`)

`T = track([(0, "home"), (12, "street")])`: places by first word: home, kitchen, day room, office, workshop, cafe, shop, hall, party, night, street, park, sea, quiet. `T.s(i)`, `T.e(i)`: word i starts, ends.
Effects are `T.name(when, loudness, side)`: rustle(t, d, l) paper(t, l) cardboard thud boxthud floorhit clink click pop splot swish whoosh tap stamp sniff squeak creak bark ping sparkle buzz(t, l) ring(t, l, times) beep chiching bounce crack;
with a length: slurp(t, d, l) marker(t, d, l) writing, lift(t, d, l); from a to b: steps(a, b, l) typing(a, b, l) runs(a, b, l, gap, side0, side1) applause birds crowd waves; giggle(t, n, l, pitch) 200 a man, 420 a woman, 560 a child.
Anything else: `T.ev(samples, t, l, side)` with `T.noise(d, lowHz, highHz, tilt, [(0, 0), (0.02, 1), (d, 0)])` or `G.` (`sfx_gen.py`), `I.` (`instruments.py`).
Music: `T.picked(...)` warm, `T.groove(...)` lively, or your own notes with `T.add(I.vibes(I.m2f(74), 0.3, T.r()), t)`. `T.finish(music=-11, effects=-14)` mixes it.
