# How it is drawn: a model landscape of paper

This film is a landscape built on a table: folded firs, cottages with red roofs, grass cut blade by blade, jointed paper deer, people made of a round head and a folded card coat. It is real 3D with real shadows, filmed from above through a long lens, so only a strip of it is sharp.
All sizes are in **metres**: a person 1.7, a fir 3, a watchtower 4. The places lie next to each other, 6.6 m apart, and the camera flies from one to the next.

## The picture

- **The land is always there.** Woods, houses and grass fill the frame to the top edge; you only place what the story needs. End every place with `l.woods()`: it plants the rest round what stands there.
- **Build in depth**: the event in front (z 0 to 1.5), what it is about behind it (z -1 to -4), tall things further back (z -4 to -9). Nobody hides anybody.
- **The picture is narrow**: at `span` 5 it is 2.8 m wide, at 8 it is 4.5 m, at 12 it is 6.7 m. Two people talking stand about 1 m apart and need a `span` of 4.5 to 5.5.
- The bottom quarter of the frame is grass or path: the captions and the buttons of the app lie over it. Keep faces and events above the middle of the lower half: look at a point about 1 m high, and people stand a little lower.
- **A room** is a floor with three walls and an open front, standing in the woods. The land goes on round it: snow outside, a lamp inside.
- **Four to eight places a film, eight to sixteen shots.** Two or three shots in a place: the whole of it, then somebody in it, then what changes. A place may come back later in another season.
- **The client's screen**: `.picture(...)` as tall as a person or taller, standing in the place like a billboard, drawn to the real layout. People stand beside it and look at it, never in front of it.

## How it moves

- **The camera never cuts.** It is one long flight: it drifts in every shot and swings into the next. It must arrive on the word that names the new thing, so a shot's `a` lies about 0.6 s before that word (1 s when the place is new).
- **The seasons tell the time.** Snow spreads over the ground, leaves turn and fall, flowers come up. "Ten years later", "that winter", "then one day": change the season on that word. It is the strongest thing this style can do: two to four times a film, each time for a reason.
- **Things rise and fall**: a house folds up out of the ground, a fence goes down like a wave, a tower comes down storey by storey, a map unfolds. Give `up` or `down` the second of the word. This is how the story is told: something is there that was not there before.
- People walk with small steps, turn, point, wave, think. One action for each cue, held for at least a second. They look at each other, or at what the sentence names.
- Deer graze, birds cross, leaves and snow fall by themselves. That is enough life for a quiet moment.

## Things that always look broken

- **Somebody inside something.** Nobody stands or walks through a fence, a table, a sofa or a tree. Behind a table means behind its back edge: the person's z is at least 0.25 smaller than the table's back edge. Check the whole walk, not only its end.
- A walk that is not finished when the next cue begins: count the metres (1.1 a second).
- A person who is needed from the first frame of a shot but rises in it. Let them stand there already, or let them walk in.
- Two pieces of card in the same plane flicker: keep them 1 cm apart.
- A house, a sign or a tall tree in front of the people (a larger z): it covers them.
- Somebody behind a stall or under an awning or a parasol: we look down, so the roof hides their head. They stand in front of it or beside it.
- A sign with more than four words, or one that is seen too short to be read.
- Two shots after each other that look at the same spot from the same distance: change the `span` by half, or go somewhere else.
